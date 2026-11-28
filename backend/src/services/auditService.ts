import {
  AuditRepository,
  type CreateAuditInput,
  type FindAllParams,
} from "../repositories/auditRepository.ts";
import {
  AuditQueryValidationError,
  type AuditResponseDto,
  type AuditCreateRequestDto,
  type AuditQueryError,
} from "../dtos/auditDto.ts";

type AuditRowFromList = Awaited<
  ReturnType<AuditRepository["findAll"]>
>["rows"][number];
type AuditRowFromCreate = Awaited<ReturnType<AuditRepository["create"]>>;

export class AuditService {
  private auditRepository: AuditRepository;

  constructor(auditRepository: AuditRepository = new AuditRepository()) {
    this.auditRepository = auditRepository;
  }

  private toDto(
    row: AuditRowFromList | NonNullable<AuditRowFromCreate>,
  ): AuditResponseDto {
    return {
      id: row.id,
      userId: row.userId,
      action: row.action,
      targetTable: row.targetTable,
      targetId: row.targetId,
      metadata: row.metadata ?? undefined,
      createdAt: row.createdAt,
    };
  }

  private validateAction(
    action: string,
  ): action is "CREATE" | "UPDATE" | "DELETE" | "LOGIN" | "LOGOUT" {
    const validActions = ["CREATE", "UPDATE", "DELETE", "LOGIN", "LOGOUT"];
    return validActions.includes(action);
  }

  async getAuditLogs(query: Record<string, unknown>) {
    const allowed = new Set([
      "page",
      "pageSize",
      "action",
      "targetTable",
      "targetId",
      "userId",
      "from",
      "to",
    ]);
    const errors: AuditQueryError[] = [];

    for (const key of Object.keys(query)) {
      if (!allowed.has(key)) {
        errors.push({ field: key, message: `Unknown parameter: ${key}` });
      }
    }

    const parseInteger = (
      field: string,
      value: unknown,
      defaultValue: number,
      min: number,
      max?: number,
    ): number => {
      if (value === undefined) return defaultValue;
      const text = String(value);
      if (!/^\d+$/.test(text)) {
        errors.push({ field, message: `${field} must be an integer` });
        return defaultValue;
      }
      const parsed = Number(text);
      if (parsed < min || (max !== undefined && parsed > max)) {
        errors.push({
          field,
          message:
            max === undefined
              ? `${field} must be at least ${min}`
              : `${field} must be between ${min} and ${max}`,
        });
        return defaultValue;
      }
      return parsed;
    };

    const page = parseInteger("page", query.page, 1, 1);
    const pageSize = parseInteger("pageSize", query.pageSize, 20, 1, 100);

    const userId =
      query.userId === undefined
        ? undefined
        : parseInteger("userId", query.userId, 0, 1);
    const targetId =
      query.targetId === undefined
        ? undefined
        : parseInteger("targetId", query.targetId, 0, 1);

    const action = typeof query.action === "string" ? query.action : undefined;
    const targetTable =
      typeof query.targetTable === "string" ? query.targetTable : undefined;

    if (query.action !== undefined && typeof query.action !== "string") {
      errors.push({ field: "action", message: "action must be a string" });
    }
    if (
      query.targetTable !== undefined &&
      typeof query.targetTable !== "string"
    ) {
      errors.push({
        field: "targetTable",
        message: "targetTable must be a string",
      });
    }

    const parseDate = (
      field: "from" | "to",
      value: unknown,
    ): Date | undefined => {
      if (value === undefined) return undefined;
      if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        errors.push({ field, message: `${field} must use YYYY-MM-DD format` });
        return undefined;
      }
      const parsed = new Date(`${value}T00:00:00.000Z`);
      if (
        Number.isNaN(parsed.getTime()) ||
        parsed.toISOString().slice(0, 10) !== value
      ) {
        errors.push({ field, message: `${field} must be a valid date` });
        return undefined;
      }
      return parsed;
    };

    const from = parseDate("from", query.from);
    let to = parseDate("to", query.to);

    if (from && to && from > to) {
      errors.push({
        field: "from",
        message: "from must be less than or equal to to",
      });
    }

    if (to) {
      to = new Date(to);
      to.setUTCDate(to.getUTCDate() + 1);
      to.setUTCMilliseconds(to.getUTCMilliseconds() - 1);
    }

    if (errors.length > 0) throw new AuditQueryValidationError(errors);

    const { rows, total } = await this.auditRepository.findAll({
      page,
      pageSize,
      action,
      targetTable,
      targetId,
      userId,
      from,
      to,
    });

    const items = rows.map((row) => {
      let metadata: Record<string, unknown> | null = null;
      if (row.metadata) {
        try {
          metadata = JSON.parse(row.metadata) as Record<string, unknown>;
        } catch {
          metadata = null;
        }
      }

      return {
        id: row.id,
        userId: row.userId,
        user: {
          id: row.userId,
          name: row.userName,
          email: row.userEmail,
        },
        action: row.action,
        targetTable: row.targetTable,
        targetId: row.targetId,
        metadata,
        createdAt: row.createdAt?.toISOString() ?? null,
      };
    });

    return {
      items,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    };
  }

  async getAuditLogById(id: number) {
    if (!Number.isInteger(id) || id <= 0) {
      throw new AuditQueryValidationError([
        { field: "id", message: "id must be a positive integer" },
      ]);
    }

    const row = await this.auditRepository.findById(id);
    if (!row) throw new Error("AUDIT_LOG_NOT_FOUND");

    let metadata: Record<string, unknown> | null = null;
    if (row.metadata) {
      try {
        metadata = JSON.parse(row.metadata) as Record<string, unknown>;
      } catch {
        metadata = null;
      }
    }

    return {
      id: row.id,
      userId: row.userId,
      user: {
        id: row.userId,
        name: row.userName,
        email: row.userEmail,
      },
      action: row.action,
      targetTable: row.targetTable,
      targetId: row.targetId,
      metadata,
      createdAt: row.createdAt?.toISOString() ?? null,
    };
  }

  async createAuditLog(
    input: AuditCreateRequestDto,
  ): Promise<AuditResponseDto> {
    if (!this.validateAction(input.action)) {
      throw new Error("INVALID_ACTION");
    }

    const createInput: CreateAuditInput = {
      userId: input.userId,
      action: input.action,
      targetTable: input.targetTable,
      targetId: input.targetId,
      metadata: input.metadata,
    };

    const row = await this.auditRepository.create(createInput);
    return this.toDto(row);
  }
}
