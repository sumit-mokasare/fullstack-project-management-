import { useEffect, useState } from "react";
import { User as UserIcon, Mail, UserCircle, BadgeCheck, Calendar, Shield, Moon } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";
import { useToast } from "@/context/ToastContext";
import { FullPageSpinner } from "@/components/ui/Spinner";
import ErrorState from "@/components/ui/ErrorState";
import Badge from "@/components/ui/Badge";
import { useTheme } from "@/context/ThemeContext";

export default function Profile() {
  const { user, fetchProfile } = useAuth();
  const { preference, setPreference } = useTheme();
  const toast = useToast();
  const [savingPreferences, setSavingPreferences] = useState(false);
  const [emailNotifications, setEmailNotifications] = useState(user?.emailNotifications !== false);
  const [loading, setLoading] = useState(!user);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) {
      fetchProfile().finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setEmailNotifications(user?.emailNotifications !== false);
  }, [user?.emailNotifications]);

  if (loading) return <FullPageSpinner label="Loading profile..." />;
  if (error) return <ErrorState message={error} onRetry={fetchProfile} />;
  if (!user) return <ErrorState message="Could not load profile" />;

  const handleEmailNotificationsChange = async (enabled) => {
    setEmailNotifications(enabled);
    setSavingPreferences(true);
    const res = await api.put("/notification/preferences", { emailNotifications: enabled });
    setSavingPreferences(false);
    if (res.success) {
      await fetchProfile();
      toast.success("Email notification preference saved.");
    } else {
      setEmailNotifications(!enabled);
      toast.error(res.message || "Could not save email notification preference");
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Profile</h1>
        <p className="text-gray-500 mt-1">Your account information</p>
      </div>
      <div className="card p-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-6">
          <div className="h-24 w-24 rounded-2xl bg-primary-100 flex items-center justify-center overflow-hidden flex-shrink-0">
            {user.avatar?.url !== "https://placeholder.com/600x400" ? (
              <img src={user.avatar.url} alt="" className="h-full w-full object-cover" />
            ) : (
              <span className="text-3xl font-bold text-primary-600">
                {`${user.username?.charAt(0) || ""}${
                  user.fullname?.trim().split(/\s+/).slice(-1)[0]?.charAt(0) || ""
                }`.toUpperCase()}
              </span>
            )}
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-gray-900">{user.fullname}</h2>
              {user.isEmailVerified && <BadgeCheck className="h-5 w-5 text-success-500" />}
            </div>
            <p className="text-gray-500">@{user.username}</p>
            <div className="flex flex-wrap gap-2 mt-3">
              <Badge variant="primary">
                <Shield size={12} /> {user.role}
              </Badge>
              <Badge variant={user.isEmailVerified ? "success" : "warning"}>
                {user.isEmailVerified ? "Email Verified" : "Email Unverified"}
              </Badge>
            </div>
          </div>
        </div>
      </div>
      <div className="card flex items-center justify-between gap-4 p-6">
        <div>
          <h3 className="font-semibold text-gray-900">Email notifications</h3>
          <p className="mt-1 text-sm text-gray-500">
            Receive emails when a task is assigned to you or is due tomorrow.
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input
            type="checkbox"
            checked={emailNotifications}
            disabled={savingPreferences}
            onChange={(event) => handleEmailNotificationsChange(event.target.checked)}
            className="h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
          />
          {savingPreferences ? "Saving..." : emailNotifications ? "On" : "Off"}
        </label>
      </div>
      <div className="card flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <Moon size={20} className="mt-0.5 text-primary-600" aria-hidden="true" />
          <div>
            <h3 className="font-semibold text-gray-900">Appearance</h3>
            <p className="mt-1 text-sm text-gray-500">Choose light or dark mode, or follow your device setting.</p>
          </div>
        </div>
        <label className="flex items-center gap-3 text-sm text-gray-700">
          <span>Theme</span>
          <select
            value={preference}
            onChange={(event) => setPreference(event.target.value)}
            className="input w-auto min-w-36"
            aria-label="Theme preference"
          >
            <option value="system">System</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </label>
      </div>

      <div className="card p-6">
        <h3 className="font-semibold text-gray-900 mb-4">Account Details</h3>
        <div className="space-y-4">
          <div className="flex items-center gap-3 py-3 border-b border-gray-100">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gray-100 flex-shrink-0">
              <UserIcon size={16} className="text-gray-500" />
            </div>
            <div className="flex-1">
              <p className="text-xs text-gray-500">Full Name</p>
              <p className="text-sm font-medium text-gray-900">{user.fullname}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 py-3 border-b border-gray-100">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gray-100 flex-shrink-0">
              <Mail size={16} className="text-gray-500" />
            </div>
            <div className="flex-1">
              <p className="text-xs text-gray-500">Email</p>
              <p className="text-sm font-medium text-gray-900">{user.email}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 py-3 border-b border-gray-100">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gray-100 flex-shrink-0">
              <UserCircle size={16} className="text-gray-500" />
            </div>
            <div className="flex-1">
              <p className="text-xs text-gray-500">Username</p>
              <p className="text-sm font-medium text-gray-900">{user.username}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 py-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gray-100 flex-shrink-0">
              <Calendar size={16} className="text-gray-500" />
            </div>
            <div className="flex-1">
              <p className="text-xs text-gray-500">Member Since</p>
              <p className="text-sm font-medium text-gray-900">
                {new Date(user.createdAt).toLocaleDateString(undefined, {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
