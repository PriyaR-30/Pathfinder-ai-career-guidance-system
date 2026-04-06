import { useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { Compass, Loader2 } from "lucide-react";
import { useNavigate } from "react-router-dom";

type StoredUser = {
  email: string;
  password: string;
};

export default function Login() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();

    if (loading) return;
    setLoading(true);

    try {
      const normalizedEmail = email.trim().toLowerCase();
      const users = JSON.parse(localStorage.getItem("users") || "[]") as StoredUser[];

      const foundUser = users.find(
        (user) => user.email.toLowerCase() === normalizedEmail && user.password === password
      );

      if (!foundUser) {
        alert("Invalid email or password.");
        return;
      }

      localStorage.setItem("user", JSON.stringify({ email: foundUser.email }));
      alert("Login successful.");
      navigate("/dashboard");
    } catch (error) {
      console.error(error);
      alert("Unable to login right now. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-[80vh] items-center justify-center">
      <motion.form
        onSubmit={handleLogin}
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md rounded-[2.5rem] border border-white/10 bg-white/5 p-12 text-center backdrop-blur-2xl"
      >
        <div className="mb-8 flex justify-center">
          <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-orange-500 shadow-lg">
            <Compass className="h-10 w-10 text-white" />
          </div>
        </div>

        <h2 className="mb-2 text-3xl font-bold">Welcome Back</h2>
        <p className="mb-6 text-gray-400">Sign in using your email & password</p>

        <input
          type="email"
          placeholder="Email"
          required
          className="mb-4 w-full rounded bg-gray-800 p-3 text-white"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <input
          type="password"
          placeholder="Password"
          required
          className="mb-6 w-full rounded bg-gray-800 p-3 text-white"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-2xl bg-blue-500 py-3 font-bold text-white hover:bg-blue-600"
        >
          {loading ? <Loader2 className="mx-auto animate-spin" /> : "Login"}
        </button>

        <p className="mt-6 text-sm text-gray-400">
          Don&apos;t have an account?{" "}
          <span className="cursor-pointer text-green-400" onClick={() => navigate("/register")}>
            Sign Up
          </span>
        </p>
      </motion.form>
    </div>
  );
}
