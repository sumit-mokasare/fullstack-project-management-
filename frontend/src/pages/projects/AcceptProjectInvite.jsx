import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "@/lib/api";
import { useToast } from "@/context/ToastContext";
import { useAuth } from "@/context/AuthContext";
import { ButtonSpinner } from "@/components/ui/Spinner";

export default function AcceptProjectInvite() {
  const { token } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const acceptInvitation = async () => {
    setSubmitting(true);
    setError("");
    const res = await api.post("/project/invitations/accept", { token });
    setSubmitting(false);
    if (!res.success) {
      setError(res.message || "Could not accept this invitation.");
      return;
    }
    toast.success("You joined the project.");
    navigate(`/projects/${res.data.projectId}`, { replace: true });
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-12">
      <section className="card w-full max-w-lg p-8 text-center">
        <h1 className="text-2xl font-bold text-gray-900">Project invitation</h1>
        <p className="mt-3 text-sm text-gray-600">
          Signed in as <strong>{user?.email}</strong>. Accept this invitation to join the project.
        </p>
        {error && <p role="alert" className="mt-4 text-sm text-error-700">{error}</p>}
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <button type="button" onClick={acceptInvitation} disabled={submitting} className="btn-primary">
            {submitting ? <ButtonSpinner /> : "Accept invitation"}
          </button>
          <Link to="/dashboard" className="btn-secondary">Cancel</Link>
        </div>
      </section>
    </main>
  );
}
