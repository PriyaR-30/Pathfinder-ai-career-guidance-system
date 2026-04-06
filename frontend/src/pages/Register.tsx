import { useState, type FormEvent } from "react";
import { useNavigate, Link } from "react-router-dom";

type StoredUser = {
  email: string;
  password: string;
};

export default function Register() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const handleRegister = (e: FormEvent) => {
    e.preventDefault();

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedPassword = password.trim();

    if (!normalizedEmail || !normalizedPassword) {
      alert("Please fill all fields.");
      return;
    }

    const users = JSON.parse(localStorage.getItem("users") || "[]") as StoredUser[];
    const userExists = users.some((user) => user.email.toLowerCase() === normalizedEmail);

    if (userExists) {
      alert("User already exists. Please login.");
      return;
    }

    users.push({
      email: normalizedEmail,
      password: normalizedPassword,
    });

    localStorage.setItem("users", JSON.stringify(users));
    alert("Registered successfully.");
    navigate("/login");
  };

  return (
    <div className="flex min-h-[80vh] items-center justify-center bg-black text-white">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-white/5 p-8">
        <h2 className="mb-6 text-center text-2xl font-bold">Register</h2>

        <form onSubmit={handleRegister} className="space-y-4">
          <input
            type="email"
            placeholder="Enter Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border border-white/20 bg-white/10 p-3 outline-none"
            required
          />

          <input
            type="password"
            placeholder="Enter Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-lg border border-white/20 bg-white/10 p-3 outline-none"
            required
          />

          <button type="submit" className="w-full rounded-lg bg-green-600 p-3 font-bold hover:bg-green-700">
            Sign Up
          </button>
        </form>

        <p className="mt-4 text-center text-gray-400">
          Already have an account?{" "}
          <Link to="/login" className="text-blue-400">
            Login
          </Link>
        </p>
      </div>
    </div>
  );
}
