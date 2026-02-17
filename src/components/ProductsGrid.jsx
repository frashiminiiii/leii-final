import React from "react";
import { Link } from "react-router-dom";
import { Star } from "lucide-react";
import { useToast } from "./toast-context";
import { readCart, writeCart } from "../utils/cartStorage";
import { logCartEvent } from "../utils/cartEvents";

export default function ProductsGrid({ products = [], user }) {
  const { showToast } = useToast();

  const handleAddToCart = (product) => {
    const availableStock = Number(product.stock ?? 20);
    if (availableStock <= 0) {
      showToast("This product is currently out of stock.");
      return;
    }

    const cart = readCart(user);
    const existingIndex = cart.findIndex((item) => item.id === product.id);
    const previousQuantity =
      existingIndex !== -1 ? Number(cart[existingIndex].quantity || 1) : 0;

    if (existingIndex !== -1) {
      const nextQuantity = Number(cart[existingIndex].quantity || 1) + 1;
      if (nextQuantity > availableStock) {
        showToast("Cannot add more than available stock.");
        return;
      }
      cart[existingIndex].quantity = nextQuantity;
    } else {
      cart.push({ ...product, quantity: 1 });
    }

    writeCart(user, cart);
    logCartEvent({
      user,
      productId: product.id,
      eventType: "add",
      quantity: 1,
      previousQuantity,
    });

    showToast("add to cart successfully");
  };

  return (
    <div className="max-w-7xl mx-auto px-4">
      <div className="mb-6">
        <h2 className="text-3xl font-bold">Products</h2>
        <p className="text-gray-600 mt-1">Products Recommended for Beginners</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {products.map((product, index) => {
          const hoverColors = [
            "hover:border-red-400 hover:bg-red-50",
            "hover:border-blue-400 hover:bg-blue-50",
            "hover:border-green-400 hover:bg-green-50",
            "hover:border-purple-400 hover:bg-purple-50",
            "hover:border-yellow-400 hover:bg-yellow-50",
            "hover:border-pink-400 hover:bg-pink-50",
            "hover:border-teal-400 hover:bg-teal-50",
            "hover:border-orange-400 hover:bg-orange-50",
          ];
          const randomHover = hoverColors[index % hoverColors.length];

          return (
            <div
              key={product.id ?? index}
              className={`bg-white shadow-md rounded-xl p-4 transition-all duration-200 flex h-full flex-col border border-slate-200 ${randomHover}`}
            >
              <Link
                to={`/products/${encodeURIComponent(product.id)}`}
                className="flex-1"
              >
                <div className="mb-3 rounded-lg border border-slate-100 bg-slate-50 p-2">
                  <img
                    src={product.image}
                    alt={product.name}
                    className="w-full h-44 object-contain"
                  />
                </div>
                <h3 className="font-semibold">{product.name}</h3>
                <p className="text-gray-600 text-sm">{product.description}</p>
                <p className="text-xs text-gray-500 mt-1">
                  Size: {(product.sizes && product.sizes[0]) || "Standard"} | Variation:{" "}
                  {(product.variations && product.variations[0]) || "Default"}
                </p>
                <p className="text-xs font-semibold mt-2">
                  {Number(product.stock ?? 20) > 0
                    ? `Available Stock: ${Number(product.stock ?? 20)}`
                    : "Out of Stock"}
                </p>
                <div className="mt-2 flex items-center gap-3 text-sm font-medium text-gray-700">
                  <span className="text-gray-500">
                    {Number(product.soldCount ?? 0)} sold
                  </span>
                  <span>{Number(product.rating ?? 4.7).toFixed(1)}</span>
                  <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                </div>
                <p className="font-bold mt-2 text-lg">
                  ₱{product.price.toLocaleString()}
                </p>
              </Link>

              <button
                className={`mt-3 w-full py-2 rounded font-semibold transition ${
                  Number(product.stock ?? 20) > 0
                    ? "bg-blue-600 text-white hover:bg-blue-700"
                    : "bg-gray-300 text-gray-600 cursor-not-allowed"
                }`}
                onClick={() => handleAddToCart(product)}
                disabled={Number(product.stock ?? 20) <= 0}
              >
                {Number(product.stock ?? 20) > 0 ? "Add to Cart" : "Out of Stock"}
              </button>
            </div>
          );
        })}
      </div>

      <div className="mt-6 text-center">
        <Link
          to="/products"
          className="inline-block px-6 py-2 border border-gray-400 rounded hover:bg-gray-100 transition"
        >
          See All Products
        </Link>
      </div>
    </div>
  );
}
