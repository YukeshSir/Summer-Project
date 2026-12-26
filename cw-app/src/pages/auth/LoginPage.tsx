import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate, useSearchParams } from "react-router-dom";
import { HardHat } from "lucide-react";
import z from "zod";
import { loginUser } from "../../services/authService";
import { safeRedirect } from "../../utils/authUtils";

export interface ICredentials {
  email: string;
  password: string;
}

const DTO = z.object({
  email: z.string().min(1, "Email is required").email("Invalid Email Format"),
  password: z.string().min(8, "Password must contain at least 8 characters"),
});

// Reusable field error message
const FieldError = ({ message }: { message?: string }) => {
  if (!message) return null;

  return (
    <p className="mt-1.5 flex items-center gap-1 text-[12px] font-medium text-red-600">
      <svg
        width="13"
        height="13"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className="shrink-0"
      >
        <circle cx="12" cy="12" r="10" />
        <line x1="12" y1="8" x2="12" y2="12" />
        <line x1="12" y1="16" x2="12.01" y2="16" />
      </svg>

      {message}
    </p>
  );
};

const Login = () => {
  const navigate = useNavigate();

  const [searchParams] = useSearchParams();
  const redirectTo = safeRedirect(searchParams.get("redirect"));
  const redirectQuery =
    redirectTo !== "/" ? `?redirect=${encodeURIComponent(redirectTo)}` : "";

  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ICredentials>({
    defaultValues: {
      email: "",
      password: "",
    },
    resolver: zodResolver(DTO),
    mode: "onSubmit",
  });

  const handleSub = async (data: ICredentials) => {
    setError(null);

    try {
      const result = await loginUser(data);

      localStorage.setItem("token", result.token);
      localStorage.setItem("user", JSON.stringify(result.user));

      // Admins go straight to their dashboard unless they were headed
      // somewhere specific (an explicit ?redirect= always wins).
      if (result.user?.role === "admin" && redirectTo === "/") {
        navigate("/admin/dashboard", { replace: true });
        return;
      }

      // Go back to where they were headed (e.g. a service page). With no
      // redirect this is "/", so the home page's "Post a project" button
      // still handles the role-based routing exactly as before.
      navigate(redirectTo, { replace: true });
    } catch (err: any) {
      setError(
        err?.response?.data?.message || "Invalid email or password. Please try again."
      );
    }
  };

  const inputIconClass =
    "pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#777A72]";

  const inputClass =
    "cw-body w-full rounded-md border-[1.5px] border-[#E5E2DA] bg-white py-3 pl-[42px] pr-3.5 text-[13.5px] text-[#303A34] outline-none transition-colors placeholder:text-[#777A72]/70 focus:border-[#244C3B]";

  const inputErrorClass = "border-red-400 focus:border-red-500";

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
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#244C3B]">
            <HardHat size={18} className="text-white" strokeWidth={2.5} />
          </div>

          <span className="cw-display text-[18px] font-bold tracking-tight text-[#244C3B]">
            Build<span className="text-[#D97745]">Connect</span>
          </span>
        </div>

        {/* Login Card */}
        <div className="rounded-md border border-[#E5E2DA] bg-white p-8">

          <h1 className="cw-display text-[26px] font-bold text-[#303A34]">
            Sign in to your account
          </h1>

          <p className="cw-body mb-6 mt-1.5 text-[13.5px] text-[#777A72]">
            Enter your details to access your workspace
          </p>

          {/* General Error Message */}
          {error && (
            <div
              role="alert"
              className="cw-body mb-4 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] text-red-700"
            >
              {error}
            </div>
          )}

          <form
            className="space-y-4"
            onSubmit={handleSubmit(handleSub)}
          >

            {/* Email */}
            <div>
              <label
                htmlFor="email"
                className="cw-body mb-1.5 block text-[13px] font-semibold text-[#303A34]"
              >
                Email
              </label>

              <div className="relative flex items-center">

                {/* Email Icon */}
                <span className={inputIconClass}>
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  >
                    <rect
                      x="3"
                      y="5"
                      width="18"
                      height="14"
                      rx="2"
                    />

                    <path d="M3 7l9 6 9-6" />
                  </svg>
                </span>

                <input
                  type="email"
                  id="email"
                  autoComplete="email"
                  placeholder="name@company.com"
                  className={`${inputClass} ${errors.email ? inputErrorClass : ""
                    }`}
                  {...register("email")}
                />
              </div>

              <FieldError message={errors.email?.message} />
            </div>

            {/* Password */}
            <div>
              <label
                htmlFor="password"
                className="cw-body mb-1.5 block text-[13px] font-semibold text-[#303A34]"
              >
                Password
              </label>

              <div className="relative flex items-center">

                <span className={inputIconClass}>
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  >
                    <rect
                      x="5"
                      y="11"
                      width="14"
                      height="9"
                      rx="1.5"
                    />

                    <path d="M8 11V7a4 4 0 018 0v4" />
                  </svg>
                </span>

                {/* The placeholder is plain text so it doesn't look like a password is already typed.
                    autoComplete="current-password" stays on purpose: it lets the browser offer the
                    user's saved password, which is what people expect on a sign-in form. */}
                <input
                  type={showPassword ? "text" : "password"}
                  id="password"
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className={`${inputClass} ${errors.password ? inputErrorClass : ""
                    }`}
                  {...register("password")}
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={
                    showPassword
                      ? "Hide password"
                      : "Show password"
                  }
                  aria-pressed={showPassword}
                  className="absolute right-3 flex items-center p-1 text-[#777A72] hover:text-[#244C3B]"
                >
                  {showPassword ? (

                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                    >
                      <path d="M17.94 17.94A10.94 10.94 0 0112 20c-7 0-11-7-11-7a20.3 20.3 0 015.06-5.94" />

                      <path d="M9.9 4.24A10.5 10.5 0 0112 4c7 0 11 7 11 7a20.3 20.3 0 01-3.22 4.36" />

                      <path d="M14.12 14.12a3 3 0 11-4.24-4.24" />

                      <path d="M1 1l22 22" />
                    </svg>
                  ) : (

                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                    >
                      <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z" />

                      <circle
                        cx="12"
                        cy="12"
                        r="3"
                      />
                    </svg>
                  )}
                </button>
              </div>

              <FieldError message={errors.password?.message} />
            </div>

            <div className="flex items-center justify-between pt-0.5">

              <label className="cw-body flex cursor-pointer items-center gap-2 text-[12.5px] text-[#777A72]">
                <input
                  id="remember"
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) =>
                    setRememberMe(e.target.checked)
                  }
                  className="h-4 w-4 cursor-pointer accent-[#244C3B]"
                />

                Remember me
              </label>

              <a
                href="/forgot-password"
                className="cw-body text-[12.5px] font-semibold text-[#244C3B] hover:underline"
              >
                Forgot password?
              </a>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="cw-body w-full rounded-md bg-[#244C3B] py-3.5 text-[14.5px] font-bold text-white transition-colors hover:bg-[#1c3b2d] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting
                ? "Signing in..."
                : "Sign in"}
            </button>

            <p className="cw-body mt-4 text-center text-[13px] text-[#777A72]">
              Don&apos;t have an account yet?{" "}

              <a
                href={`/Sign-up/customer${redirectQuery}`}
                className="font-bold text-[#244C3B] hover:underline"
              >
                Sign up
              </a>
            </p>

          </form>
        </div>
      </div>
    </section>
  );
};

export default Login;