import React from "react";
import { User, ShoppingCart } from "lucide-react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import SearchBar from "./SearchBar";

export default function Header({ user, onLogout, role }) {
  const navigate = useNavigate();
  const location = useLocation();

  const handleSearch = (query) => {
    const searchText = query.trim();

    if (!searchText) {
      navigate("/", { replace: true });
      return;
    }

    const params = new URLSearchParams(location.search);
    params.set("search", searchText);

    navigate(
      {
        pathname: "/products",
        search: params.toString(),
      },
      { replace: true },
    );
  };

  const handleLogout = async () => {
    await onLogout();
    navigate("/", { replace: true });
  };

  return (
    <header className="h-20 bg-white/95 backdrop-blur shadow-md w-full flex items-center">
      <div className="flex items-center justify-between w-full max-w-7xl mx-auto px-4 sm:px-6 h-full gap-3">
        {/* Logo */}
        <h1
          className="text-2xl sm:text-3xl font-light text-brown-700 cursor-pointer whitespace-nowrap"
          onClick={() => navigate("/")}
        >
          Artisan Alley
        </h1>

        {/* Search bar */}
        {role !== "admin" && (
          <div className="hidden md:block flex-1 max-w-md">
            <SearchBar placeholder="Search products..." onSearch={handleSearch} />
          </div>
        )}

        <div className="flex items-center gap-2 sm:gap-3">
          {/* CART ICON - Only show for non-admin users */}
          {role !== "admin" && (
            <button
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-slate-50 hover:bg-slate-100 transition"
              onClick={() => navigate("/cart")}
            >
              <ShoppingCart className="w-5 h-5 text-slate-700" />
            </button>
          )}

          {/* Admin Login Icon - Only show if role is admin */}
          {role === "admin" && (
            <button
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-slate-50 hover:bg-slate-100 transition"
              onClick={() => navigate("/admin")}
            >
              <User className="w-5 h-5 text-slate-700" />
            </button>
          )}

          {/* Authentication Nav */}
          <nav>
            {user ? (
              <button
                onClick={handleLogout}
                className="px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 transition"
              >
                Log Out
              </button>
            ) : (
              <Link
                to="/login"
                className="px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 transition"
              >
                Login
              </Link>
            )}
          </nav>
        </div>
      </div>
    </header>
  );
}
