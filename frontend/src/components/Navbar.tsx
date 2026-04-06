import { Link, NavLink } from "react-router-dom";
import { signOut } from "firebase/auth";
import { useAuthState } from "react-firebase-hooks/auth";
import { auth } from "../lib/firebase";

const baseLinkClass = "rounded-md px-3 py-2 text-sm font-medium transition-colors";

export default function Navbar() {
  const [user] = useAuthState(auth);
  const localUser = (() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "null") as { email?: string } | null;
    } catch {
      return null;
    }
  })();
  const isAuthenticated = Boolean(user || localUser);

  const navClassName = ({ isActive }: { isActive: boolean }) =>
    `${baseLinkClass} ${isActive ? "bg-orange-500 text-black" : "text-zinc-200 hover:bg-zinc-800"}`;

  const handleSignOut = async () => {
    try {
      await signOut(auth);
    } catch {
      // No Firebase session to sign out from.
    }
    localStorage.removeItem("user");
    window.location.href = "/login";
  };

  return (
    <header className="border-b border-zinc-800 bg-zinc-950/90 backdrop-blur">
      <div className="container mx-auto flex items-center justify-between px-4 py-3">
        <Link to="/" className="text-lg font-semibold text-orange-400">
          Pathfinder AI
        </Link>

        <nav className="flex items-center gap-2">
          <NavLink to="/" className={navClassName} end>
            Home
          </NavLink>

          {isAuthenticated ? (
            <>
              <NavLink to="/dashboard" className={navClassName}>
                Dashboard
              </NavLink>
              <NavLink to="/assessment" className={navClassName}>
                Assessment
              </NavLink>
              <NavLink to="/profile" className={navClassName}>
                Profile
              </NavLink>
              <button
                type="button"
                onClick={handleSignOut}
                className="rounded-md bg-zinc-800 px-3 py-2 text-sm font-medium text-zinc-100 transition-colors hover:bg-zinc-700"
              >
                Logout
              </button>
            </>
          ) : (
            <NavLink to="/login" className={navClassName}>
              Login
            </NavLink>
          )}
        </nav>
      </div>
    </header>
  );
}
