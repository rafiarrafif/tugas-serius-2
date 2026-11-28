import { redirect } from "react-router";
import type { Route } from "./+types/logout";
import { logoutAccount } from "../../src/modules/auth/services/auth.service";

import {
  clearAccountProfile,
  clearAuthToken,
  getAuthToken,
} from "../lib/auth-session.server";

export async function action({ request }: Route.ActionArgs) {
  const token = getAuthToken(request);

  if (token) {
    try {
      await logoutAccount(token);
    } catch (error) {
      console.error("Failed to persist logout audit log:", error);
    }

    const headers = new Headers();
    headers.append("Set-Cookie", clearAuthToken());
    headers.append("Set-Cookie", clearAccountProfile());

    return redirect("/auth/login", {
      headers,
    });
  }

  return redirect("/auth/login");
}

export async function loader() {
  return redirect("/auth/login");
}
