"use client";

import { useState } from "react";
import Link from "next/link";

interface TriageResult {
  recommendedSpecialty: string;
  confidence: number;
  urgencyLevel: "LOW" | "MODERATE" | "HIGH";
  aiAssessment: string;
  disclaimer: string;
  logId: string;
}

export default function Home() {
  const [symptoms, setSymptoms] = useState("");
  const [duration, setDuration] = useState("1-2 days");
  const [age, setAge] = useState("22");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<TriageResult | null>(null);
  const [error, setError] = useState("");

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setResult(null);

    try {
      const res = await fetch("/api/triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symptoms, duration, age }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Something went wrong");
      setResult(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error analyzing symptoms");
    } finally {
      setLoading(false);
    }
  };

  const urgencyColors = {
    HIGH: "bg-red-100 text-red-800 border-red-300",
    MODERATE: "bg-amber-100 text-amber-800 border-amber-300",
    LOW: "bg-emerald-100 text-emerald-800 border-emerald-300",
  };

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 py-12 px-4">
      <div className="max-w-3xl mx-auto space-y-8">
        {/* Top Doctor Portal Link */}
        <div className="flex justify-end">
          <Link
            href="/doctor"
            className="text-xs font-semibold text-teal-700 hover:text-teal-800 bg-teal-50 border border-teal-200 px-3.5 py-1.5 rounded-full transition"
          >
            Open Doctor Triage Queue →
          </Link>
        </div>

        {/* Header */}
        <header className="text-center space-y-2">
          <span className="inline-block px-3 py-1 text-xs font-semibold tracking-wider text-teal-700 uppercase bg-teal-100 rounded-full">
            Synapse Health AI
          </span>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            AI-Powered Symptom Checker & Teleconsultation
          </h1>
          <p className="text-slate-600">
            Describe your symptoms for preliminary AI triage and connect with a specialist via WebRTC video.
          </p>
        </header>

        {/* Symptom Input Form */}
        <form
          onSubmit={handleAnalyze}
          className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 space-y-5"
        >
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Describe your symptoms
            </label>
            <textarea
              rows={4}
              required
              placeholder="e.g., Persistent throbbing headache on one side with mild nausea since yesterday morning..."
              value={symptoms}
              onChange={(e) => setSymptoms(e.target.value)}
              className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Duration</label>
              <select
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="w-full rounded-xl border border-slate-300 p-2.5 text-sm bg-white"
              >
                <option value="Less than 24 hours">Less than 24 hours</option>
                <option value="1-2 days">1–2 days</option>
                <option value="3-7 days">3–7 days</option>
                <option value="More than a week">More than a week</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Age</label>
              <input
                type="number"
                min={1}
                max={120}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="w-full rounded-xl border border-slate-300 p-2.5 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 bg-teal-600 hover:bg-teal-700 disabled:bg-teal-400 text-white font-semibold rounded-xl transition cursor-pointer"
          >
            {loading ? "Analyzing Symptoms with AI..." : "Run AI Symptom Assessment"}
          </button>

          {error && <p className="text-sm text-red-600 font-medium">{error}</p>}
        </form>

        {/* Triage Result Card */}
        {result && (
          <section className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div>
                <p className="text-xs text-slate-500 uppercase font-semibold">
                  Recommended Specialist
                </p>
                <h2 className="text-2xl font-bold text-teal-700">
                  {result.recommendedSpecialty}
                </h2>
              </div>
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold border ${
                  urgencyColors[result.urgencyLevel]
                }`}
              >
                {result.urgencyLevel} URGENCY ({result.confidence}% match)
              </span>
            </div>

            <p className="text-slate-700 leading-relaxed">{result.aiAssessment}</p>

            <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-xs text-slate-400 max-w-md">{result.disclaimer}</p>
              <Link
                href={`/consult/${result.logId}`}
                className="inline-flex justify-center items-center px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-xl transition"
              >
                Start Video Teleconsultation →
              </Link>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}