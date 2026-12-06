import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  Edit3,
  Layers,
  RefreshCw,
  ScanFace,
  ShieldCheck,
  Sparkles,
  Video,
} from "lucide-react";
import { emotionService } from "../services/api";
import { EmotionAnalysisResult, FaceBoundingBox } from "../types";
import { EmotionOrbCanvas } from "../components/three/EmotionOrbCanvas";
import { MoodBadge, MOOD_DOT_COLORS } from "../components/ui/MoodBadge";

const EXPRESSIONS = ["Happy", "Sad", "Angry", "Fearful", "Surprised", "Disgusted", "Neutral"];

const RELIABILITY_STYLES: Record<string, string> = {
  High: "bg-[#244D3B]/15 text-[#244D3B] border-[#244D3B]/30",
  Moderate: "bg-[#D8E65B]/40 text-[#495712] border-[#B4C431]/50",
  Low: "bg-[#FF725E]/18 text-[#B8301E] border-[#FF725E]/35",
  "Self-Reported": "bg-[#D98AB5]/25 text-[#7A355B] border-[#D98AB5]/45",
};

const QUALITY_STYLES: Record<string, string> = {
  Good: "text-[#244D3B]",
  Fair: "text-[#B5461B]",
  Poor: "text-[#B8301E]",
  "N/A": "text-[#44382F]/60",
};

export const EmotionStudioPage: React.FC = () => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasOverlayRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [mode, setMode] = useState<"webcam" | "manual">("webcam");
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [capturedDataUrl, setCapturedDataUrl] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [samplingStatus, setSamplingStatus] = useState("");
  const [result, setResult] = useState<EmotionAnalysisResult | null>(null);
  const [saveConsent, setSaveConsent] = useState(true);
  const [feedbackNote, setFeedbackNote] = useState("");
  const [manualMood, setManualMood] = useState("Neutral");
  const [correctionMood, setCorrectionMood] = useState<string>("");
  const [savingCorrection, setSavingCorrection] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const drawBoundingBoxes = useCallback(
    (boxes: FaceBoundingBox[], imgWidth: number, imgHeight: number) => {
      const overlay = canvasOverlayRef.current;
      if (!overlay) return;
      overlay.width = imgWidth;
      overlay.height = imgHeight;
      const ctx = overlay.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, overlay.width, overlay.height);

      boxes.forEach((box, idx) => {
        ctx.strokeStyle = idx === 0 ? "#F07848" : "#244D3B";
        ctx.lineWidth = 3;
        ctx.strokeRect(box.x, box.y, box.w, box.h);

        const len = Math.min(22, box.w * 0.22);
        ctx.strokeStyle = "#D8E65B";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(box.x, box.y + len);
        ctx.lineTo(box.x, box.y);
        ctx.lineTo(box.x + len, box.y);
        ctx.stroke();
      });
    },
    []
  );

  const startCamera = async () => {
    setCameraError("");
    setErrorMsg("");
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError("Webcam API is unavailable in this browser context.");
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 960 }, height: { ideal: 540 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCapturedDataUrl(null);
      setCameraActive(true);
    } catch (err: any) {
      setCameraError(
        err?.name === "NotAllowedError"
          ? "Camera permission was declined. You can grant permission or use Manual Mood Selection instead."
          : "Unable to access webcam. Ensure a camera is connected and available."
      );
    }
  };

  const captureFrameToDataUrl = (): { dataUrl: string; width: number; height: number } | null => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return null;

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return {
      dataUrl: canvas.toDataURL("image/jpeg", 0.9),
      width: canvas.width,
      height: canvas.height,
    };
  };

  const sampleTemporalBurst = async (count = 5, intervalMs = 220): Promise<string[]> => {
    const frames: string[] = [];
    for (let i = 0; i < count; i++) {
      setSamplingStatus(`Sampling frame ${i + 1}/${count}...`);
      const frame = captureFrameToDataUrl();
      if (frame) {
        frames.push(frame.dataUrl);
      }
      if (i < count - 1) {
        await new Promise((resolve) => setTimeout(resolve, intervalMs));
      }
    }
    return frames;
  };

  const handleCaptureExpression = () => {
    setErrorMsg("");
    const frame = captureFrameToDataUrl();
    if (!frame) {
      setErrorMsg("Camera stream is not ready yet.");
      return;
    }
    setCapturedDataUrl(frame.dataUrl);
  };

  const handleAnalyzeNow = async () => {
    setErrorMsg("");
    setAnalyzing(true);
    setSamplingStatus("Preparing capture...");
    try {
      let framesToAnalyze: string[] = [];
      let previewFrame: string | null = capturedDataUrl;

      if (capturedDataUrl) {
        framesToAnalyze = [capturedDataUrl];
      } else {
        framesToAnalyze = await sampleTemporalBurst(5, 220);
        if (framesToAnalyze.length === 0) {
          setErrorMsg("Please start the camera or capture an expression first.");
          return;
        }
        previewFrame = framesToAnalyze[framesToAnalyze.length - 1];
        setCapturedDataUrl(previewFrame);
      }

      setSamplingStatus("Aligning face, checking quality & smoothing frames...");
      const res: EmotionAnalysisResult = await emotionService.analyze({
        frames_base64: framesToAnalyze,
        save_record: saveConsent,
        optional_user_feedback: feedbackNote.trim() || undefined,
      });
      setResult(res);
      setCorrectionMood(res.expression);

      if (previewFrame) {
        const img = new Image();
        img.onload = () => {
          drawBoundingBoxes(res.bounding_boxes || [], img.width, img.height);
        };
        img.src = previewFrame;
      }

      if (!res.face_detected || res.valid_frames_analyzed === 0) {
        const issueHint = res.quality_report?.issues?.join(" · ");
        setErrorMsg(
          issueHint ||
            "No clear face met quality checks. Center your face with soft front lighting and click Retry Analysis."
        );
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.detail || "Expression analysis encountered an error.");
    } finally {
      setAnalyzing(false);
      setSamplingStatus("");
    }
  };

  const handleRetryAnalysis = () => {
    setCapturedDataUrl(null);
    setResult(null);
    setErrorMsg("");
    const overlay = canvasOverlayRef.current;
    if (overlay) {
      const ctx = overlay.getContext("2d");
      ctx?.clearRect(0, 0, overlay.width, overlay.height);
    }
  };

  const handleManualAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setAnalyzing(true);
    try {
      const res: EmotionAnalysisResult = await emotionService.analyze({
        manual_expression: manualMood,
        save_record: saveConsent,
        optional_user_feedback: feedbackNote.trim() || undefined,
      });
      setResult(res);
      setCorrectionMood(res.expression);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.detail || "Manual check-in failed.");
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSaveUserCorrection = async () => {
    if (!correctionMood) return;
    setSavingCorrection(true);
    setErrorMsg("");
    try {
      const notePrefix =
        result && !result.is_self_reported
          ? `[User corrected AI estimate '${result.expression}' -> '${correctionMood}']`
          : "[User self-reported mood]";
      const combinedNote = feedbackNote.trim()
        ? `${notePrefix} ${feedbackNote.trim()}`
        : notePrefix;
      const res: EmotionAnalysisResult = await emotionService.analyze({
        manual_expression: correctionMood,
        source_override: "user_corrected",
        save_record: saveConsent,
        optional_user_feedback: combinedNote,
      });
      setResult(res);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.detail || "Could not save self-reported mood.");
    } finally {
      setSavingCorrection(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Editorial Studio Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-xs uppercase tracking-[0.22em] text-[#F07848] font-semibold">
            Signature Experience
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#44382F] mt-1 flex items-center gap-3">
            <ScanFace className="w-8 h-8 text-[#244D3B]" />
            Emotion Studio
          </h1>
          <p className="text-sm text-[#44382F]/70 mt-1 max-w-2xl">
            Multi-frame temporal capture with YuNet alignment, quality validation, and an
            expression-reactive 3D sculpture. Frames are discarded immediately after analysis.
          </p>
        </div>

        <div className="inline-flex p-1.5 rounded-full bg-[#FFF9F0] border border-[#44382F]/12 shadow-sm self-start">
          <button
            onClick={() => setMode("webcam")}
            className={`px-4 py-1.5 rounded-full text-xs font-medium transition ${
              mode === "webcam"
                ? "bg-[#244D3B] text-[#FFF9F0]"
                : "text-[#44382F]/70 hover:text-[#44382F]"
            }`}
          >
            Webcam Studio
          </button>
          <button
            onClick={() => {
              stopCamera();
              setMode("manual");
            }}
            className={`px-4 py-1.5 rounded-full text-xs font-medium transition ${
              mode === "manual"
                ? "bg-[#244D3B] text-[#FFF9F0]"
                : "text-[#44382F]/70 hover:text-[#44382F]"
            }`}
          >
            Manual Mood Selection
          </button>
        </div>
      </div>

      {/* Warm Ethical Disclaimer */}
      <div className="rounded-3xl border border-[#F07848]/30 bg-[#FFF9F0] px-5 py-3.5 flex items-start gap-3 text-xs text-[#44382F]/85 shadow-sm">
        <AlertTriangle className="w-4 h-4 text-[#F07848] shrink-0 mt-0.5" />
        <p>
          <strong>Approximate Visual Estimate:</strong> Facial expression analysis estimates outward
          visual cues only—it is not a psychological diagnosis or certainty about how you feel
          inside. You can override any estimate with your self-reported mood.
        </p>
      </div>

      {/* Main Immersive Stage */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left: Webcam Frame & Controls */}
        <div className="lg:col-span-7 editorial-card rounded-5xl p-5 sm:p-7 space-y-5">
          {mode === "webcam" ? (
            <>
              <div className="relative aspect-video w-full rounded-4xl overflow-hidden bg-[#2B241E] border-2 border-[#44382F]/15 flex items-center justify-center shadow-inner">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className={`w-full h-full object-cover ${
                    cameraActive && !capturedDataUrl ? "block" : "hidden"
                  }`}
                />
                {capturedDataUrl && (
                  <img
                    src={capturedDataUrl}
                    alt="Captured expression frame"
                    className="w-full h-full object-cover"
                  />
                )}
                <canvas
                  ref={canvasOverlayRef}
                  className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                />

                {/* Animated editorial corner brackets when camera is active */}
                {(cameraActive || capturedDataUrl) && (
                  <div className="pointer-events-none absolute inset-4 border border-[#FFF9F0]/20 rounded-3xl" />
                )}

                {!cameraActive && !capturedDataUrl && (
                  <div className="text-center p-6 space-y-3">
                    <div className="w-16 h-16 mx-auto rounded-full bg-[#F4EBDD]/15 border border-[#FFF9F0]/25 flex items-center justify-center">
                      <Video className="w-7 h-7 text-[#D8E65B]" />
                    </div>
                    <p className="font-serif text-lg text-[#FFF9F0]">Camera is resting</p>
                    <p className="text-xs text-[#FFF9F0]/70 max-w-sm mx-auto leading-relaxed">
                      Click <strong>Start Camera</strong> to grant permission, then tap{" "}
                      <strong>Analyze Now</strong> for a 5-frame smoothed expression check.
                    </p>
                  </div>
                )}

                {/* Cinematic Warm Scanning Overlay */}
                <AnimatePresence>
                  {analyzing && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="absolute inset-0 bg-[#244D3B]/30 backdrop-blur-[1px] pointer-events-none"
                    >
                      <div className="absolute left-0 right-0 h-1 bg-gradient-to-r from-transparent via-[#D8E65B] to-transparent shadow-[0_0_20px_#D8E65B] animate-scan-beam" />
                      <div className="absolute bottom-4 left-4 px-4 py-1.5 rounded-full bg-[#FFF9F0]/95 text-xs font-medium text-[#244D3B] flex items-center gap-2 shadow-md">
                        <Sparkles className="w-3.5 h-3.5 text-[#F07848] animate-spin" />
                        {samplingStatus || "Analyzing temporal frames..."}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {cameraError && (
                <div className="p-3.5 rounded-2xl bg-[#FF725E]/15 border border-[#FF725E]/35 text-xs text-[#9E2818]">
                  {cameraError}
                </div>
              )}

              <div className="flex flex-wrap gap-2.5">
                {!cameraActive ? (
                  <button
                    onClick={startCamera}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#244D3B] hover:bg-[#F07848] text-xs sm:text-sm font-medium text-[#FFF9F0] transition shadow-sm"
                  >
                    <Camera className="w-4 h-4" />
                    Start Camera
                  </button>
                ) : (
                  <button
                    onClick={stopCamera}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#FF725E]/18 border border-[#FF725E]/40 text-xs sm:text-sm font-medium text-[#9E2818] hover:bg-[#FF725E]/28 transition"
                  >
                    <CameraOff className="w-4 h-4" />
                    Stop Camera
                  </button>
                )}

                <button
                  onClick={handleCaptureExpression}
                  disabled={!cameraActive || analyzing}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#F4EBDD] border border-[#44382F]/15 text-xs sm:text-sm font-medium text-[#44382F] hover:border-[#F07848] disabled:opacity-40 transition"
                >
                  Capture Expression
                </button>

                <button
                  onClick={handleAnalyzeNow}
                  disabled={(!cameraActive && !capturedDataUrl) || analyzing}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#F07848] hover:bg-[#FF725E] text-xs sm:text-sm font-semibold text-[#FFF9F0] disabled:opacity-40 transition shadow-sm"
                >
                  <Sparkles className="w-4 h-4" />
                  {analyzing ? "Analyzing..." : "Analyze Now"}
                </button>

                <button
                  onClick={handleRetryAnalysis}
                  disabled={analyzing}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-transparent border border-[#44382F]/15 text-xs sm:text-sm font-medium text-[#44382F]/75 hover:text-[#44382F] transition"
                >
                  <RefreshCw className="w-4 h-4" />
                  Retry Analysis
                </button>
              </div>
            </>
          ) : (
            <form onSubmit={handleManualAnalyze} className="space-y-5 py-2">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-[#44382F]">
                  Self-Reported Mood Check-In
                </h2>
                <p className="text-xs text-[#44382F]/65 mt-1">
                  Prefer not to use the camera? Select your current mood below. Self-reported
                  entries are recorded distinctly from AI expression estimates.
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {EXPRESSIONS.map((expr) => (
                  <button
                    type="button"
                    key={expr}
                    onClick={() => setManualMood(expr)}
                    className={`px-3.5 py-3 rounded-2xl text-xs font-medium border transition flex items-center gap-2 ${
                      manualMood === expr
                        ? "bg-[#244D3B] border-[#244D3B] text-[#FFF9F0] shadow-sm"
                        : "bg-[#F4EBDD]/60 border-[#44382F]/12 text-[#44382F] hover:border-[#F07848]"
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: MOOD_DOT_COLORS[expr] }}
                    />
                    {expr}
                  </button>
                ))}
              </div>
              <button
                type="submit"
                disabled={analyzing}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#F07848] hover:bg-[#244D3B] text-sm font-medium text-[#FFF9F0] transition"
              >
                <Sparkles className="w-4 h-4" />
                {analyzing ? "Submitting..." : "Log Self-Reported Mood"}
              </button>
            </form>
          )}

          {/* Consent & Reflection Note */}
          <div className="pt-4 border-t border-[#44382F]/10 space-y-3">
            <label className="flex items-start gap-2.5 cursor-pointer text-xs text-[#44382F]/80">
              <input
                type="checkbox"
                checked={saveConsent}
                onChange={(e) => setSaveConsent(e.target.checked)}
                className="mt-0.5 rounded border-[#44382F]/30 text-[#244D3B] focus:ring-[#F07848]"
              />
              <span>
                <strong className="text-[#44382F]">Save Mood Consent:</strong> Persist the
                numerical expression estimate to my Mood History (camera footage is never saved).
              </span>
            </label>

            <input
              type="text"
              value={feedbackNote}
              onChange={(e) => setFeedbackNote(e.target.value)}
              placeholder="Optional journal note (e.g., 'Morning sunlight check-in')..."
              className="w-full px-4 py-2.5 rounded-2xl bg-[#F4EBDD]/60 border border-[#44382F]/12 focus:border-[#F07848] focus:bg-[#FFF9F0] focus:outline-none text-xs text-[#44382F]"
            />
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-[#FF725E]/15 border border-[#FF725E]/35 text-xs text-[#9E2818]">
              {errorMsg}
            </div>
          )}
        </div>

        {/* Right: 3D Sculpture + Diagnostics & User Correction */}
        <div className="lg:col-span-5 editorial-card rounded-5xl p-6 sm:p-7 flex flex-col justify-between space-y-5">
          {result ? (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.2em] text-[#F07848] font-semibold">
                    {result.is_self_reported
                      ? "User Self-Reported Mood"
                      : "Estimated Facial Expression"}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
                    <span className="font-serif text-3xl font-semibold text-[#44382F]">
                      {result.expression}
                    </span>
                    <MoodBadge mood={result.expression} confidence={result.confidence} />
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-[#44382F]/60">Wellness Cue</p>
                  <p className="font-display text-xl font-bold text-[#244D3B]">
                    {result.mood_score}/100
                  </p>
                </div>
              </div>

              {/* Quality, Valid Frames & Reliability */}
              <div className="grid grid-cols-3 gap-2.5 text-xs">
                <div className="p-3 rounded-2xl bg-[#F4EBDD]/70 border border-[#44382F]/10">
                  <p className="text-[10px] uppercase text-[#44382F]/60 flex items-center gap-1">
                    <Layers className="w-3 h-3 text-[#F07848]" /> Frames
                  </p>
                  <p className="font-mono font-semibold text-[#44382F] mt-0.5">
                    {result.is_self_reported
                      ? "Manual"
                      : `${result.valid_frames_analyzed}/${result.frames_submitted}`}
                  </p>
                </div>

                <div className="p-3 rounded-2xl bg-[#F4EBDD]/70 border border-[#44382F]/10">
                  <p className="text-[10px] uppercase text-[#44382F]/60">Quality</p>
                  <p
                    className={`font-semibold mt-0.5 ${
                      QUALITY_STYLES[result.quality_status] || "text-[#44382F]"
                    }`}
                  >
                    {result.quality_status}
                  </p>
                </div>

                <div className="p-3 rounded-2xl bg-[#F4EBDD]/70 border border-[#44382F]/10">
                  <p className="text-[10px] uppercase text-[#44382F]/60">Reliability</p>
                  <span
                    className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                      RELIABILITY_STYLES[result.reliability] || RELIABILITY_STYLES.Low
                    }`}
                  >
                    {result.reliability}
                  </span>
                </div>
              </div>

              <div className="rounded-3xl bg-[#F4EBDD]/60 border border-[#44382F]/10 p-2">
                <EmotionOrbCanvas mood={result.expression} className="w-full h-44" showCaption />
              </div>

              {/* 7-Expression Distribution */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#44382F]/80 uppercase tracking-wider">
                    Seven-Expression Distribution
                  </span>
                  {result.frame_consistency !== null && result.frame_consistency !== undefined && (
                    <span className="text-[11px] text-[#44382F]/60">
                      Consistency: {Math.round(result.frame_consistency * 100)}%
                    </span>
                  )}
                </div>
                {EXPRESSIONS.map((expr) => {
                  const pct = result.expression_distribution?.[expr] ?? 0;
                  return (
                    <div key={expr} className="space-y-0.5">
                      <div className="flex justify-between text-xs">
                        <span className="text-[#44382F]">{expr}</span>
                        <span className="font-mono text-[#44382F]/65">{pct.toFixed(1)}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-[#F4EBDD] overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.min(100, pct)}%` }}
                          transition={{ duration: 0.55 }}
                          className="h-full rounded-full"
                          style={{ backgroundColor: MOOD_DOT_COLORS[expr] || "#8C7868" }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Manual Mood Correction */}
              {!result.is_self_reported && (
                <div className="p-4 rounded-3xl bg-[#F4EBDD]/70 border border-[#44382F]/12 space-y-2.5">
                  <p className="text-xs font-semibold text-[#44382F] flex items-center gap-1.5">
                    <Edit3 className="w-3.5 h-3.5 text-[#F07848]" />
                    Correct Estimate / Self-Report Actual Mood
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {EXPRESSIONS.map((expr) => (
                      <button
                        key={expr}
                        type="button"
                        onClick={() => setCorrectionMood(expr)}
                        className={`px-2.5 py-1 rounded-full text-[11px] border transition ${
                          correctionMood === expr
                            ? "bg-[#244D3B] border-[#244D3B] text-[#FFF9F0]"
                            : "bg-[#FFF9F0] border-[#44382F]/12 text-[#44382F]/75 hover:border-[#F07848]"
                        }`}
                      >
                        {expr}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={savingCorrection || !correctionMood}
                    onClick={handleSaveUserCorrection}
                    className="w-full py-2.5 rounded-full bg-[#244D3B] hover:bg-[#F07848] text-xs font-medium text-[#FFF9F0] transition"
                  >
                    {savingCorrection
                      ? "Saving Self-Reported Mood..."
                      : `Log "${correctionMood}" as Self-Reported Mood`}
                  </button>
                </div>
              )}

              {/* Personalized Reflection */}
              <div className="p-4 rounded-3xl bg-[#244D3B] text-[#FFF9F0] space-y-1">
                <p className="text-[11px] uppercase tracking-widest text-[#D8E65B] font-semibold flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Companion Reflection
                </p>
                <p className="text-xs leading-relaxed text-[#FFF9F0]/90">
                  {result.motivational_message}
                </p>
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#44382F]/60 pt-1">
                <span className="inline-flex items-center gap-1 truncate max-w-[65%]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#244D3B] shrink-0" />
                  {result.analysis_engine}
                </span>
                <span>
                  {result.saved ? (
                    <span className="text-[#244D3B] font-medium inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Saved
                    </span>
                  ) : (
                    "Preview only"
                  )}
                </span>
              </div>
            </motion.div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8 space-y-4">
              <EmotionOrbCanvas mood="Neutral" className="w-full h-52" showCaption />
              <div className="space-y-1.5 max-w-xs">
                <h3 className="font-serif text-xl font-semibold text-[#44382F]">
                  Ready for Your Check-In
                </h3>
                <p className="text-xs text-[#44382F]/65 leading-relaxed">
                  Start your camera and click <strong>Analyze Now</strong> to sample multiple frames,
                  or choose <strong>Manual Mood Selection</strong>.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
