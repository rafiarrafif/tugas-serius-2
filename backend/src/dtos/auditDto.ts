export interface AuditResponseDto {
  id: number;
  userId: number;
  action: string; // 'CREATE', 'UPDATE', 'DELETE', 'LOGIN', 'LOGOUT'
  targetTable: string;
  targetId: number;
  metadata?: string;
  createdAt?: Date | null;
}

export interface AuditCreateRequestDto {
  userId: number;
  action: "CREATE" | "UPDATE" | "DELETE" | "LOGIN" | "LOGOUT";
  targetTable: string;
  targetId: number;
  metadata?: string;
}

export interface AuditQueryError {
  field: string;
  message: string;
}

export class AuditQueryValidationError extends Error {
  errors: AuditQueryError[];

  constructor(errors: AuditQueryError[]) {
    super("VALIDATION_ERROR");
    this.errors = errors;
  }
}

export interface AuditLogListItemDto {
  id: number;
  userId: number;
  userName: string;
  userEmail: string;
  action: string;
  targetTable: string;
  targetId: number;
  metadata: Record<string, unknown> | null;
  createdAt: Date | null;
}
