import { useState } from "react";
import { useLocation, Link } from "react-router-dom";
import { Mail, Send } from "lucide-react";
import AuthLayout from "./AuthLayout";
import { api } from "@/lib/api";
import { ButtonSpinner } from "@/components/ui/Spinner";
import { emailSchema } from "@/lib/velidetorSchema";
import { useToast } from "@/context/ToastContext";

export default function VerifyEmail() {
  const location = useLocation();
  const toast = useToast();
  const [email, setEmail] = useState(location.state?.email || "");
  const [loading, setLoading] = useState(false);
  const [fieldError, setFieldError] = useState("");

  const handleResend = async (e) => {
    e.preventDefault();
    setFieldError("");
    const result = emailSchema.safeParse(email);
    if (!result.success) {
      setFieldError(result.error.issues[0]?.message || "Enter a valid email address");
      return;
    }
    setLoading(true);
    const res = await api.post("/userAuth/resent-verification", { email: result.data });
    setLoading(false);
    if (res.success || res.statusCode === 200) {
      toast.success("Verification email sent.");
    } else {
      toast.error(res.message || "Failed to resend verification email");
    }
  };

  return (
    <AuthLayout title="Verify your email" subtitle="We sent a verification link to your email address">
      <div className="flex flex-col items-center gap-4 py-4">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-50">
          <Mail className="h-8 w-8 text-primary-500" />
        </div>
        <p className="text-sm text-gray-500 text-center max-w-xs">
          Click the link in the email to verify your account, then sign in. The link expires in 20 minutes.
        </p>
      </div>
      <form onSubmit={handleResend} className="space-y-4 mt-2">
        <div>
          <label className="label">Email address</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="input"
            required
            aria-invalid={!!fieldError}
          />
          {fieldError && <p className="mt-1 text-xs text-error-600">{fieldError}</p>}
        </div>
        <button type="submit" disabled={loading} className="btn-primary w-full">
          {loading ? (
            <ButtonSpinner />
          ) : (
            <>
              <Send size={16} /> Resend verification email
            </>
          )}
        </button>
      </form>
      <p className="text-center text-sm text-gray-500 mt-5">
        Already verified?{" "}
        <Link to="/login" className="text-primary-600 font-medium hover:text-primary-700">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
