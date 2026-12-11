import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const logs = await prisma.symptomLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 20,
      include: {
        user: {
          select: { name: true, email: true },
        },
      },
    });

    return NextResponse.json({ logs });
  } catch (error) {
    console.error("Fetch logs error:", error);
    return NextResponse.json(
      { error: "Failed to fetch triage logs" },
      { status: 500 }
    );
  }
}