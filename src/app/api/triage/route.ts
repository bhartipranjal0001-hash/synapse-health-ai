import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  try {
    const { symptoms, duration, age } = await req.json();

    if (!symptoms || !symptoms.trim()) {
      return NextResponse.json({ error: "Please enter your symptoms." }, { status: 400 });
    }

    // 1. Call Python FastAPI AI Engine
    const backendUrl = (process.env.AI_BACKEND_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");

    let aiRes: Response;
    try {
      aiRes = await fetch(`${backendUrl}/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symptoms, duration, age: Number(age) || 25 }),
        // Render free tier can take ~50s to wake up
        signal: AbortSignal.timeout(60000),
      });
    } catch (fetchError) {
      console.error("Could not reach AI backend at", backendUrl, fetchError);
      return NextResponse.json(
        { error: "The AI service is unreachable or still waking up. Please try again in a minute." },
        { status: 503 }
      );
    }

    if (!aiRes.ok) {
      const errText = await aiRes.text();
      console.error("AI backend error:", aiRes.status, errText, "URL:", `${backendUrl}/analyze`);
      return NextResponse.json(
        { error: `AI service returned an error (${aiRes.status}).` },
        { status: 502 }
      );
    }

    const aiData = await aiRes.json();

    // 2. Ensure a demo patient exists in Neon DB so logs save cleanly
    const patient = await prisma.user.upsert({
      where: { email: "patient@synapsehealth.ai" },
      update: {},
      create: {
        name: "Demo Patient",
        email: "patient@synapsehealth.ai",
        password: "demo_hashed_password",
        role: "PATIENT",
      },
    });

    // 3. Save SymptomLog in Neon PostgreSQL
    const savedLog = await prisma.symptomLog.create({
      data: {
        userId: patient.id,
        symptoms,
        aiAssessment: aiData.aiAssessment,
        urgencyLevel: aiData.urgencyLevel,
        recommendedSpecialty: aiData.recommendedSpecialty,
      },
    });

    return NextResponse.json({ ...aiData, logId: savedLog.id });
  } catch (error) {
    console.error("Triage API error:", error);
    return NextResponse.json(
      { error: "Something went wrong while analyzing your symptoms. Please try again." },
      { status: 500 }
    );
  }
}