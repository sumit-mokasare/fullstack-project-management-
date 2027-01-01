import { useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { Lock, Eye, EyeOff } from "lucide-react";
import AuthLayout from "./AuthLayout";
import { api } from "@/lib/api";
import { ButtonSpinner } from "@/components/ui/Spinner";
import { useToast } from "@/context/ToastContext";
import { getFirstFieldErrors, resetPasswordSchema } from "@/lib/velidetorSchema";

export default function ResetPassword() {
  const { token } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFieldErrors({});
    const result = resetPasswordSchema.safeParse({ password });
    if (!result.success) {
      setFieldErrors(getFirstFieldErrors(result.error.issues));
      return;
    }
    setLoading(true);
    const res = await api.post(`/userAuth/changePassword/${token}`, result.data);
    setLoading(false);
    if (res.success) {
      toast.success("Password changed successfully.");
      setTimeout(() => navigate("/login"), 3000);
    } else {
      toast.error(res.message || "Failed to reset password");
    }
  };

  return (
    <AuthLayout title="Reset password" subtitle="Enter your new password">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">New password</label>
          <div className="relative">
            <Lock size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="input pl-10 pr-10"
              required
              minLength={8}
              aria-invalid={!!fieldErrors.password}
            />
            {fieldErrors.password && <p className="mt-1 text-xs text-error-600">{fieldErrors.password}</p>}
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>
        <button type="submit" disabled={loading} className="btn-primary w-full">
          {loading ? <ButtonSpinner /> : "Reset password"}
        </button>
      </form>
      <p className="text-center text-sm text-gray-500 mt-5">
        <Link to="/login" className="text-primary-600 font-medium hover:text-primary-700">
          Back to sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
