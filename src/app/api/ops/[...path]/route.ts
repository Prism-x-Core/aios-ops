import type { NextRequest } from "next/server";
import { handleOpsRequest } from "@/lib/api/ops-router";

async function routeHandler(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  return handleOpsRequest(req, path);
}

export const GET = routeHandler;
export const POST = routeHandler;
export const PUT = routeHandler;
export const PATCH = routeHandler;
export const DELETE = routeHandler;
