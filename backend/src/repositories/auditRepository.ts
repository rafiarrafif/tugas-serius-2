import { and, count, desc, eq, gte, lte, type SQL } from "drizzle-orm";
import { getDb } from "../db/index.ts";
import { auditLogs, users } from "../db/schema.ts";

export interface FindAllParams {
  userId?: number;
  action?: string;
  targetTable?: string;
  targetId?: number;
  from?: Date;
  to?: Date;
  page: number;
  pageSize: number;
}

export interface CreateAuditInput {
  userId: number;
  action: "CREATE" | "UPDATE" | "DELETE" | "LOGIN" | "LOGOUT";
  targetTable: string;
  targetId: number;
  metadata?: string;
}

export class AuditRepository {
  async findAll(params: FindAllParams) {
    const db = await getDb();

    const conditions: SQL[] = [];
    if (params.userId !== undefined)
      conditions.push(eq(auditLogs.userId, params.userId));
    if (params.action) conditions.push(eq(auditLogs.action, params.action));
    if (params.targetTable)
      conditions.push(eq(auditLogs.targetTable, params.targetTable));
    if (params.targetId !== undefined)
      conditions.push(eq(auditLogs.targetId, params.targetId));
    if (params.from) conditions.push(gte(auditLogs.createdAt, params.from));
    if (params.to) conditions.push(lte(auditLogs.createdAt, params.to));

    const where = conditions.length > 0 ? and(...conditions) : undefined;
    const offset = (params.page - 1) * params.pageSize;

    const rows = await db
      .select({
        id: auditLogs.id,
        userId: auditLogs.userId,
        userName: users.name,
        userEmail: users.email,
        action: auditLogs.action,
        targetTable: auditLogs.targetTable,
        targetId: auditLogs.targetId,
        metadata: auditLogs.metadata,
        createdAt: auditLogs.createdAt,
      })
      .from(auditLogs)
      .leftJoin(users, eq(auditLogs.userId, users.id))
      .where(where)
      .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
      .offset(offset)
      .fetch(params.pageSize);

    const totals = await db
      .select({ total: count() })
      .from(auditLogs)
      .where(where);

    return { rows, total: Number(totals[0]?.total ?? 0) };
  }

  async create(input: CreateAuditInput) {
    const db = await getDb();

    const rows = await db.insert(auditLogs).output().values({
      userId: input.userId,
      action: input.action,
      targetTable: input.targetTable,
      targetId: input.targetId,
      metadata: input.metadata,
    });

    return rows[0];
  }

  async findById(id: number) {
    const db = await getDb();
    const rows = await db
      .select({
        id: auditLogs.id,
        userId: auditLogs.userId,
        userName: users.name,
        userEmail: users.email,
        action: auditLogs.action,
        targetTable: auditLogs.targetTable,
        targetId: auditLogs.targetId,
        metadata: auditLogs.metadata,
        createdAt: auditLogs.createdAt,
      })
      .from(auditLogs)
      .leftJoin(users, eq(auditLogs.userId, users.id))
      .where(eq(auditLogs.id, id));
    return rows[0];
  }
}
