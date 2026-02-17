// src/components/PageWrapper.jsx
import React from "react";

export default function PageWrapper({ children }) {
  return <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">{children}</div>;
}
