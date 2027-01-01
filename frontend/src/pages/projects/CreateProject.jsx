import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { api } from "@/lib/api";
import { ButtonSpinner } from "@/components/ui/Spinner";
import { useToast } from "@/context/ToastContext";
import { getApiFieldErrors, getFirstFieldErrors, projectSchema } from "@/lib/velidetorSchema";

export default function CreateProject() {
  const navigate = useNavigate();
  const toast = useToast();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFieldErrors({});
    const result = projectSchema.safeParse({ name, description });
    if (!result.success) {
      setFieldErrors(getFirstFieldErrors(result.error.issues));
      return;
    }
    setLoading(true);
    const res = await api.post("/project/createProject", result.data);
    setLoading(false);
    if (res.success) {
      toast.success("Project created.");
      navigate(`/projects/${res.data._id}`);
    } else {
      const apiErrors = getApiFieldErrors(res);
      if (Object.keys(apiErrors).length) setFieldErrors(apiErrors);
      else toast.error(res.message || "Failed to create project");
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700 transition-colors"
      >
        <ArrowLeft size={16} /> Back
      </button>
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Create New Project</h1>
        <p className="text-gray-500 mt-1">Set up a new project for your team</p>
      </div>
      <div className="card p-6">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="label">Project Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="My Awesome Project"
              className="input"
              required
              minLength={3}
              aria-invalid={!!fieldErrors.name}
            />
            {fieldErrors.name && <p className="mt-1 text-xs text-error-600">{fieldErrors.name}</p>}
            <p className="text-xs text-gray-400 mt-1">At least 3 characters</p>
          </div>
          <div>
            <label className="label">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what this project is about..."
              className="input min-h-[120px] resize-y"
              required
              minLength={5}
              aria-invalid={!!fieldErrors.description}
            />
            {fieldErrors.description && <p className="mt-1 text-xs text-error-600">{fieldErrors.description}</p>}
            <p className="text-xs text-gray-400 mt-1">At least 5 characters</p>
          </div>
          <div className="flex gap-3">
            <button type="submit" disabled={loading} className="btn-primary flex-1">
              {loading ? <ButtonSpinner /> : "Create Project"}
            </button>
            <button type="button" onClick={() => navigate(-1)} className="btn-secondary">
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
