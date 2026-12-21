import { NextResponse } from "next/server";

export function successResponse(data: unknown, message = "Success", status = 200) {
  return NextResponse.json(
    {
      success: true,
      message,
      data,
    },
    { status }
  );
}

export function errorResponse(message = "An error occurred", status = 400, errors: unknown = null) {
  return NextResponse.json(
    {
      success: false,
      message,
      errors,
    },
    { status }
  );
}

// Client API base URL - relative path ensures requests always target the current origin & port
export const API_BASE = "";
