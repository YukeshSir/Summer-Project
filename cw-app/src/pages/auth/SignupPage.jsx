import React, { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { HardHat, Check } from "lucide-react";
import { registerUser } from "../../services/authService";
import { safeRedirect } from "../../utils/authUtils"; // adjust path to wherever you saved authService.ts

// The five services a customer can request on the Add Project page, spelled exactly
// as they are stored on a project (project.projectType). A contractor's trades therefore
// line up with the jobs customers actually post.
// Keep this list in sync with SERVICE_PARSERS in Project-Controller.ts.
const TRADE_OPTIONS = [
  "Painting",
  "Tiling and Flooring",
  "Carpentry and Woodwork",
  "Electrical Works",
  "Plumbing Installation",
];

const Signup = () => {
  const navigate = useNavigate();

  // Same redirect handling as LoginPage: /Sign-up/customer?redirect=/services/painting
  const [searchParams] = useSearchParams();
  const redirectTo = safeRedirect(searchParams.get("redirect"));
  const redirectQuery =
    redirectTo !== "/" ? `?redirect=${encodeURIComponent(redirectTo)}` : "";

  const [role, setRole] = useState("customer");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);

  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  // Contractor-only fields — kept separate from `form` so switching
  // back to "customer" doesn't need to clear them, and so the basic
  // fields above stay identical to the original signup shape.
  const [contractorInfo, setContractorInfo] = useState({
    businessName: "",
    serviceCity: "",
    phone: "",
    trades: [],
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  function handleContractorChange(e) {
    setContractorInfo({ ...contractorInfo, [e.target.name]: e.target.value });
  }

  function toggleTrade(trade) {
    setContractorInfo((prev) => ({
      ...prev,
      trades: prev.trades.includes(trade)
        ? prev.trades.filter((t) => t !== trade)
        : [...prev.trades, trade],
    }));
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    if (role === "contractor") {
      if (!contractorInfo.businessName.trim()) {
        setError("Business / trade name is required");
        return;
      }
      if (!contractorInfo.serviceCity.trim()) {
        setError("Service city is required");
        return;
      }
      if (!contractorInfo.phone.trim()) {
        setError("Phone number is required");
        return;
      }
      if (contractorInfo.trades.length === 0) {
        setError("Select at least one trade");
        return;
      }
    }

    setLoading(true);

    try {
      const payload = {
        firstName: form.firstName,
        lastName: form.lastName,
        email: form.email,
        password: form.password,
        passwordConfirm: form.confirmPassword,
        role,
        ...(role === "contractor"
          ? {
              businessName: contractorInfo.businessName,
              serviceCity: contractorInfo.serviceCity,
              phone: contractorInfo.phone,
              trades: contractorInfo.trades,
            }
          : {}),
      };

      const result = await registerUser(payload);

      localStorage.setItem("token", result.token);
      localStorage.setItem("user", JSON.stringify(result.user));

      // Go back to where they were headed. With no redirect this is "/",
      // same as before.
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(
        err?.response?.data?.message || "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const inputIconClass =
    "pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#777A72]";

  const inputClass =
    "cw-body w-full rounded-md border-[1.5px] border-[#E5E2DA] bg-white py-3 pl-[42px] pr-3.5 text-[13.5px] text-[#303A34] outline-none transition-colors placeholder:text-[#777A72]/70 focus:border-[#244C3B]";

  const plainInputClass =
    "cw-body w-full rounded-md border-[1.5px] border-[#E5E2DA] bg-white py-3 px-3.5 text-[13.5px] text-[#303A34] outline-none transition-colors placeholder:text-[#777A72]/70 focus:border-[#244C3B]";

  return (
    <section className="flex min-h-screen w-full items-center justify-center bg-[#F7F5F0] p-6">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700&family=Inter:wght@400;500;600&display=swap');
        .cw-display { font-family: 'Archivo', sans-serif; }
        .cw-body { font-family: 'Inter', sans-serif; }
      `}</style>

      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="mb-7 flex items-center justify-center gap-2.5">
          <div className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-md bg-[#244C3B]">
            <HardHat size={18} className="text-white" strokeWidth={2.5} />
          </div>
          <span className="cw-display text-[18px] font-bold tracking-tight text-[#244C3B]">
            Build<span className="text-[#D97745]">Connect</span>
          </span>
        </div>

        {/* Signup Card */}
        <div className="rounded-md border border-[#E5E2DA] bg-white p-8">
          <h1 className="cw-display text-[26px] font-bold text-[#303A34]">
            Create your account
          </h1>
          <p className="cw-body mb-6.5 mt-1.5 text-[13.5px] text-[#777A72]">
            Get started with your free workspace
          </p>

          {error && (
            <div className="cw-body mb-4 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] text-red-700">
              {error}
            </div>
          )}

          <form className="space-y-4.5" onSubmit={handleSubmit}>
            {/* Account type */}
            <div>
              <label className="cw-body mb-1.5 block text-[13px] font-semibold text-[#303A34]">
                I'm signing up as a
              </label>
              <div className="grid grid-cols-2 gap-2 rounded-md bg-[#F7F5F0] p-1 border border-[#E5E2DA]">
                <button
                  type="button"
                  onClick={() => setRole("customer")}
                  aria-pressed={role === "customer"}
                  className={`cw-body flex items-center justify-center gap-2 rounded py-2.5 text-[13px] font-bold transition-colors ${
                    role === "customer"
                      ? "bg-[#244C3B] text-white border border-[#244C3B]"
                      : "text-[#777A72] hover:text-[#303A34]"
                  }`}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <circle cx="12" cy="8" r="3.5" />
                    <path d="M5 20c0-3.5 3-6 7-6s7 2.5 7 6" />
                  </svg>
                  Customer
                </button>
                <button
                  type="button"
                  onClick={() => setRole("contractor")}
                  aria-pressed={role === "contractor"}
                  className={`cw-body flex items-center justify-center gap-2 rounded py-2.5 text-[13px] font-bold transition-colors ${
                    role === "contractor"
                      ? "bg-[#244C3B] text-white border border-[#244C3B]"
                      : "text-[#777A72] hover:text-[#303A34]"
                  }`}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M14.7 6.3a1 1 0 010 1.4l-1 1 3.6 3.6 1-1a1 1 0 011.4 1.4l-5 5a1 1 0 01-1.4-1.4l1-1-3.6-3.6-1 1a1 1 0 01-1.4-1.4l5-5a1 1 0 011.4 0z" />
                    <path d="M3 21l4.5-1.2L18 9.3l-3-3L4.2 16.5 3 21z" />
                  </svg>
                  Contractor
                </button>
              </div>
              <p className="cw-body mt-1.5 text-[12px] text-[#777A72]">
                {role === "customer"
                  ? "Post jobs and hire contractors for your projects."
                  : "Find work and manage jobs from customers near you."}
              </p>
            </div>

            {/* First / Last Name */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="firstName"
                  className="cw-body mb-1.5 block text-[13px] font-semibold text-[#303A34]"
                >
                  First name
                </label>
                <div className="relative flex items-center">
                  <span className={inputIconClass}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <circle cx="12" cy="8" r="3.5" />
                      <path d="M5 20c0-3.5 3-6 7-6s7 2.5 7 6" />
                    </svg>
                  </span>
                  <input
                    type="text"
                    name="firstName"
                    id="firstName"
                    placeholder="Jane"
                    autoComplete="given-name"
                    required
                    value={form.firstName}
                    onChange={handleChange}
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="lastName"
                  className="cw-body mb-1.5 block text-[13px] font-semibold text-[#303A34]"
                >
                  Last name
                </label>
                <div className="relative flex items-center">
                  <input
                    type="text"
                    name="lastName"
                    id="lastName"
                    placeholder="Cooper"
                    autoComplete="family-name"
                    required
                    value={form.lastName}
                    onChange={handleChange}
                    className={plainInputClass}
                  />
                </div>
              </div>
            </div>

            {/* Email */}
            <div>
              <label
                htmlFor="email"
                className="cw-body mb-1.5 block text-[13px] font-semibold text-[#303A34]"
              >
                Email
              </label>
              <div className="relative flex items-center">
                <span className={inputIconClass}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <rect x="3" y="5" width="18" height="14" rx="2" />
                    <path d="M3 7l9 6 9-6" />
                  </svg>
                </span>
                <input
                  type="email"
                  name="email"
                  id="email"
                  placeholder="name@company.com"
                  autoComplete="email"
                  required
                  value={form.email}
                  onChange={handleChange}
                  className={inputClass}
                />
              </div>
            </div>

            {/* Password.
                autoComplete="new-password" stops the browser from filling in a saved password,
                and the placeholder is plain text so it doesn't look like a password is already typed. */}
            <div>
              <label
                htmlFor="password"
                className="cw-body mb-1.5 block text-[13px] font-semibold text-[#303A34]"
              >
                Password
              </label>
              <div className="relative flex items-center">
                <span className={inputIconClass}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <rect x="5" y="11" width="14" height="9" rx="1.5" />
                    <path d="M8 11V7a4 4 0 018 0v4" />
                  </svg>
                </span>
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  id="password"
                  placeholder="At least 8 characters"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={form.password}
                  onChange={handleChange}
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3 flex items-center p-1 text-[#777A72] hover:text-[#244C3B]"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Confirm Password */}
            <div>
              <label
                htmlFor="confirmPassword"
                className="cw-body mb-1.5 block text-[13px] font-semibold text-[#303A34]"
              >
                Confirm password
              </label>
              <div className="relative flex items-center">
                <span className={inputIconClass}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <rect x="5" y="11" width="14" height="9" rx="1.5" />
                    <path d="M8 11V7a4 4 0 018 0v4" />
                  </svg>
                </span>
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  name="confirmPassword"
                  id="confirmPassword"
                  placeholder="Re-enter your password"
                  autoComplete="new-password"
                  required
                  value={form.confirmPassword}
                  onChange={handleChange}
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  aria-label="Toggle confirm password visibility"
                  className="absolute right-3 flex items-center p-1 text-[#777A72] hover:text-[#244C3B]"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Contractor-only fields */}
            {role === "contractor" && (
              <div className="space-y-4.5 rounded-md border border-[#E5E2DA] bg-[#F7F5F0] p-4">
                <p className="cw-body text-[12px] font-bold uppercase tracking-wide text-[#A4501F]">
                  Contractor details
                </p>

                <div>
                  <label
                    htmlFor="businessName"
                    className="cw-body mb-1.5 block text-[13px] font-semibold text-[#303A34]"
                  >
                    Business / trade name
                  </label>
                  <input
                    type="text"
                    name="businessName"
                    id="businessName"
                    placeholder="e.g. Sharma Builders"
                    autoComplete="organization"
                    required
                    value={contractorInfo.businessName}
                    onChange={handleContractorChange}
                    className={plainInputClass}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="serviceCity"
                      className="cw-body mb-1.5 block text-[13px] font-semibold text-[#303A34]"
                    >
                      Service city
                    </label>
                    <input
                      type="text"
                      name="serviceCity"
                      id="serviceCity"
                      placeholder="e.g. Kathmandu"
                      required
                      value={contractorInfo.serviceCity}
                      onChange={handleContractorChange}
                      className={plainInputClass}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="phone"
                      className="cw-body mb-1.5 block text-[13px] font-semibold text-[#303A34]"
                    >
                      Phone number
                    </label>
                    <input
                      type="tel"
                      name="phone"
                      id="phone"
                      placeholder="98XXXXXXXX"
                      autoComplete="tel"
                      required
                      value={contractorInfo.phone}
                      onChange={handleContractorChange}
                      className={plainInputClass}
                    />
                  </div>
                </div>

                <div>
                  <label className="cw-body mb-1.5 block text-[13px] font-semibold text-[#303A34]">
                    Trades you work in
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {TRADE_OPTIONS.map((trade) => {
                      const active = contractorInfo.trades.includes(trade);
                      return (
                        <button
                          key={trade}
                          type="button"
                          onClick={() => toggleTrade(trade)}
                          className={[
                            "cw-body flex items-center gap-2 rounded-md border px-3 py-2 text-[12.5px] font-medium text-left transition-colors",
                            active
                              ? "border-[#244C3B] bg-[#244C3B]/10 text-[#244C3B]"
                              : "border-[#E5E2DA] bg-white text-[#303A34] hover:border-[#244C3B]",
                          ].join(" ")}
                        >
                          <span
                            className={[
                              "w-3.5 h-3.5 rounded flex items-center justify-center border shrink-0",
                              active ? "bg-[#244C3B] border-[#244C3B]" : "border-[#CFCBBE]",
                            ].join(" ")}
                          >
                            {active && <Check size={10} className="text-white" />}
                          </span>
                          {trade}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Terms */}
            <div className="flex items-center justify-between pt-0.5">
              <label className="cw-body flex cursor-pointer items-center gap-2 text-[12.5px] text-[#777A72]">
                <input
                  id="terms"
                  type="checkbox"
                  checked={agreeTerms}
                  onChange={(e) => setAgreeTerms(e.target.checked)}
                  required
                  className="h-4 w-4 cursor-pointer accent-[#244C3B]"
                />
                I agree to the{" "}
                <a href="#" className="font-semibold text-[#244C3B] hover:underline">
                  Terms &amp; Privacy
                </a>
              </label>
            </div>

            {/* Signup Button */}
            <button
              type="submit"
              disabled={loading}
              className="cw-body w-full rounded-md bg-[#244C3B] py-3.5 text-[14.5px] font-bold text-white transition-colors hover:bg-[#1c3b2d] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading
                ? "Creating account..."
                : `Create account as ${role === "customer" ? "customer" : "contractor"}`}
            </button>

          
            <p className="cw-body mt-4.5 text-center text-[13px] text-[#777A72]">
              Already have an account?{" "}
              <a
                href={`/Login${redirectQuery}`}
                className="font-bold text-[#244C3B] hover:underline"
              >
                Sign in
              </a>
            </p>
          </form>
        </div>
      </div>
    </section>
  );
};

export default Signup;