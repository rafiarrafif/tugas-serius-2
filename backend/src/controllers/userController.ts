import type { Request, Response } from "express";
import { UserService } from "../services/userService.ts";
import { AuditService } from "../services/auditService.ts";
import { normalizePagination } from "../utils/paginationHelper.ts";

export class UserController {
  private userService: UserService;
  private auditService: AuditService;

  constructor(
    userService: UserService = new UserService(),
    auditService: AuditService = new AuditService(),
  ) {
    this.userService = userService;
    this.auditService = auditService;
  }

  private handleError(res: Response, error: unknown): Response {
    if (error instanceof Error && error.message === "EMAIL_ALREADY_EXISTS") {
      return res
        .status(409)
        .json({ status: "fail", message: "Email sudah terdaftar" });
    }
    if (error instanceof Error && error.message === "INVALID_CREDENTIALS") {
      return res
        .status(401)
        .json({ status: "fail", message: "Email atau password salah" });
    }
    if (error instanceof Error && error.message === "INVALID_TOKEN") {
      return res
        .status(401)
        .json({ status: "fail", message: "Token tidak valid" });
    }
    return res.status(500).json({
      status: "error",
      message: "Terjadi kesalahan pada server",
      error: error instanceof Error ? error.message : String(error),
    });
  }

  getUsers = async (req: Request, res: Response): Promise<Response> => {
    try {
      const { page, limit } = normalizePagination(
        req.query.page,
        req.query.limit,
      );
      const search =
        typeof req.query.search === "string" ? req.query.search : undefined;
      const role =
        typeof req.query.role === "string" ? req.query.role : undefined;

      const { data, total } = await this.userService.getAllUsers({
        search,
        role,
        page,
        limit,
      });

      return res
        .status(200)
        .json({ status: "success", meta: { page, limit, total }, data });
    } catch (error) {
      return this.handleError(res, error);
    }
  };

  createUser = async (req: Request, res: Response): Promise<Response> => {
    try {
      const user = await this.userService.createUser(req.body);
      return res.status(201).json({ status: "success", data: user });
    } catch (error) {
      return this.handleError(res, error);
    }
  };

  login = async (req: Request, res: Response): Promise<Response> => {
    try {
      const { email, password } = req.body;
      const result = await this.userService.login(email, password);

      const forwardedFor = req.headers["x-forwarded-for"];
      const ipAddress =
        typeof forwardedFor === "string"
          ? forwardedFor.split(",")[0].trim()
          : req.ip || req.socket.remoteAddress || "";

      await this.auditService.createAuditLog({
        userId: result.user.id,
        action: "LOGIN",
        targetTable: "USERS",
        targetId: result.user.id,
        metadata: JSON.stringify({
          ip_address: ipAddress,
          user_agent: req.get("user-agent") || "",
          result: "SUCCESS",
        }),
      });

      return res.status(201).json({ status: "success", data: result });
    } catch (error) {
      return this.handleError(res, error);
    }
  };

  me = async (req: Request, res: Response): Promise<Response> => {
    try {
      const token = req.headers.auth_token;
      if (typeof token !== "string" || token.length === 0) {
        throw new Error("INVALID_TOKEN");
      }

      const user = await this.userService.getCurrentUser(token);
      return res.status(201).json({
        status: "success",
        message: "Token valid",
        data: user,
      });
    } catch (error) {
      return this.handleError(res, error);
    }
  };

  logout = async (req: Request, res: Response): Promise<Response> => {
    try {
      const token = req.headers.auth_token;
      if (typeof token !== "string" || token.length === 0) {
        throw new Error("INVALID_TOKEN");
      }

      const user = await this.userService.getCurrentUser(token);

      // Persist audit log for successful logout
      await this.auditService.createAuditLog({
        userId: user.userId,
        action: "LOGOUT",
        targetTable: "USERS",
        targetId: user.userId,
      });

      return res.status(200).json({
        status: "success",
        message: "Logout berhasil",
      });
    } catch (error) {
      return this.handleError(res, error);
    }
  };
}
