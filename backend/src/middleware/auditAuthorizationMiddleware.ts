import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";

const forbidden = (res: Response) =>
  res.status(403).json({
    status: "fail",
    message: "Anda tidak memiliki izin untuk mengakses audit log",
  });

export const requireAuditAdmin = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const cookieToken = req.headers.cookie
    ?.split(";")
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith("auth_token="))
    ?.slice("auth_token=".length);
  const headerToken = req.headers.auth_token;
  const token =
    typeof headerToken === "string"
      ? headerToken
      : typeof cookieToken === "string"
        ? cookieToken
        : undefined;

  if (!token) return forbidden(res);

  try {
    const payload = jwt.verify(
      token,
      process.env.JWT_SECRET ?? "development-secret",
    );

    if (
      typeof payload !== "object" ||
      payload === null ||
      payload.role !== "admin"
    ) {
      return forbidden(res);
    }

    req.userId =
      typeof payload.userId === "number" ? payload.userId : undefined;
    req.userRole = payload.role;
    return next();
  } catch {
    return forbidden(res);
  }
};
