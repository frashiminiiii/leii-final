import React, { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { Star } from "lucide-react";
import { useToast } from "../components/toast-context";
import BackButton from "../components/BackButton";
import { readCart, writeCart } from "../utils/cartStorage";
import { logCartEvent } from "../utils/cartEvents";
import { addSellerMessage } from "../utils/sellerMessages";
import { parseProductDetails } from "../utils/productDetails";

export default function ProductView({ products = [], user }) {
  const { id } = useParams();
  const { showToast } = useToast();
  const productById = products.find((p) => String(p.id) === id);
  const legacyIndex = Number.parseInt(id, 10);
  const productByIndex = Number.isNaN(legacyIndex) ? null : products[legacyIndex];
  const product = productById ?? productByIndex;
  const [quantity, setQuantity] = useState(1);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatMessage, setChatMessage] = useState("");
  const details = parseProductDetails(product?.description || "");
  const availableSizes =
    product?.sizes?.length > 0 ? product.sizes : details.sizes;
  const availableVariations =
    product?.variations?.length > 0 ? product.variations : details.variations;
  const [selectedSize, setSelectedSize] = useState("");
  const [selectedVariation, setSelectedVariation] = useState("");
  const normalizedSizes =
    availableSizes.length > 0 ? availableSizes : ["Standard"];
  const normalizedVariations =
    availableVariations.length > 0 ? availableVariations : ["Default"];
  const currentSize = normalizedSizes.includes(selectedSize)
    ? selectedSize
    : normalizedSizes[0];
  const currentVariation = normalizedVariations.includes(selectedVariation)
    ? selectedVariation
    : normalizedVariations[0];

  if (!product) return <p className="text-gray-500 p-6">Product not found.</p>;

  const handleAddToCart = () => {
    const availableStock = Number(product.stock ?? 20);
    if (availableStock <= 0) {
      showToast("This product is currently out of stock.");
      return;
    }

    const cart = readCart(user);
    const existing = cart.find(
      (p) =>
        p.id === product.id &&
        (p.selectedSize || "Standard") === currentSize &&
        (p.selectedVariation || "Default") ===
          currentVariation,
    );
    const previousQuantity = existing ? Number(existing.quantity || 1) : 0;
    const currentCartQuantity = Number(existing?.quantity || 0);
    const targetQuantity = currentCartQuantity + Number(quantity || 1);

    if (targetQuantity > availableStock) {
      showToast("Requested quantity is higher than available stock.");
      return;
    }

    if (existing) existing.quantity += quantity;
    else {
      cart.push({
        ...product,
        quantity,
        selectedSize: currentSize,
        selectedVariation: currentVariation,
      });
    }
    writeCart(user, cart);
    logCartEvent({
      user,
      productId: product.id,
      variantId: `${currentSize}|${currentVariation}`,
      eventType: "add",
      quantity,
      previousQuantity,
    });

    showToast("add to cart successfully");
  };

  const handleSendSupportMessage = () => {
    const message = chatMessage.trim();
    if (!message) {
      showToast("Type your message first.");
      return;
    }

    addSellerMessage({
      buyerName: user?.user_metadata?.full_name || user?.email?.split("@")[0] || "Customer",
      buyerEmail: user?.email || "customer@artisan-alley.local",
      sellerName: "Support Team",
      productName: product.name,
      content: message,
    });

    setChatMessage("");
    setIsChatOpen(false);
    showToast("Message sent to support.");
  };

  const normalizedComments = (product.comments && product.comments.length > 0
    ? product.comments
    : [
        { buyerName: "Mika Santos", rating: 5, text: "Great item, good quality." },
        {
          buyerName: "John Reyes",
          rating: 4.8,
          text: "Support is responsive and helpful.",
        },
      ]
  ).map((comment, idx) => {
    if (typeof comment === "string") {
      const fallbackBuyers = ["Anna Cruz", "Paolo Dela Rosa", "Ivy Ramos"];
      return {
        buyerName: fallbackBuyers[idx % fallbackBuyers.length],
        rating: Number((4.5 + (idx % 5) * 0.1).toFixed(1)),
        text: comment,
      };
    }
    return {
      buyerName: comment.buyerName || `Buyer ${idx + 1}`,
      rating: Number(comment.rating ?? 4.7),
      text: comment.text || "Great product.",
    };
  });

  return (
    <div className="max-w-7xl mx-auto p-6 space-y-8">
      <BackButton fallbackTo="/products" label="Back" />
      <div className="flex flex-col lg:flex-row gap-8">
        <div className="flex-1">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-md">
            <img
              src={product.image}
              alt={product.name}
              className="w-full h-96 object-contain"
            />
          </div>
        </div>
        <div className="flex-1 flex flex-col gap-4">
          <h1 className="text-3xl font-bold">{product.name}</h1>
          <p className="text-gray-600">
            {details.description || product.description}
          </p>
          <div className="flex items-center gap-3 text-sm font-medium text-gray-700">
            <span className="text-gray-500">
              {Number(product.soldCount ?? 0)} sold
            </span>
            <span>{Number(product.rating ?? 4.7).toFixed(1)}</span>
            <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
          </div>
          <p className="text-sm font-semibold text-slate-700">
            {Number(product.stock ?? 20) > 0
              ? `Available Stock: ${Number(product.stock ?? 20)}`
              : "Out of Stock"}
          </p>
          <p className="text-2xl font-bold">
            ₱{product.price.toLocaleString()}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Size
              </label>
              <select
                value={currentSize}
                onChange={(e) => setSelectedSize(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 bg-white"
              >
                {normalizedSizes.map((sizeOption) => (
                  <option key={sizeOption} value={sizeOption}>
                    {sizeOption}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Variation
              </label>
              <select
                value={currentVariation}
                onChange={(e) => setSelectedVariation(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 bg-white"
              >
                {normalizedVariations.map((variationOption) => (
                  <option key={variationOption} value={variationOption}>
                    {variationOption}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-4 mt-4">
            <span className="font-medium">Quantity:</span>
            <button
              onClick={() => setQuantity(Math.max(1, quantity - 1))}
              className="w-10 h-10 bg-gray-200 rounded-full font-bold hover:bg-gray-300 transition"
            >
              -
            </button>
            <span className="w-10 text-center">{quantity}</span>
            <button
              onClick={() => setQuantity(quantity + 1)}
              disabled={
                Number(product.stock ?? 20) <= 0 ||
                quantity >= Number(product.stock || 20)
              }
              className="w-10 h-10 bg-gray-200 rounded-full font-bold hover:bg-gray-300 transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              +
            </button>
          </div>

          <button
            onClick={handleAddToCart}
            disabled={Number(product.stock ?? 20) <= 0}
            className={`mt-6 w-full py-3 rounded-xl font-semibold transition ${
              Number(product.stock ?? 20) > 0
                ? "bg-blue-600 text-white hover:bg-blue-700"
                : "bg-gray-300 text-gray-600 cursor-not-allowed"
            }`}
          >
            {Number(product.stock ?? 20) > 0 ? "Add to Cart" : "Out of Stock"}
          </button>

          <div className="mt-4 flex flex-wrap gap-2">
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
              Secure Checkout
            </span>
            <span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
              Quality Guaranteed
            </span>
            <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700">
              Easy Returns
            </span>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
        <h2 className="text-xl font-semibold">Product Details</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
            <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">
              Available Sizes
            </p>
            <p className="font-medium text-gray-800">
              {normalizedSizes.join(", ")}
            </p>
          </div>
          <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
            <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">
              Available Variations
            </p>
            <p className="font-medium text-gray-800">
              {normalizedVariations.join(", ")}
            </p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
        <h2 className="text-xl font-semibold">Chat Support</h2>
        <div className="flex items-center justify-between gap-4">
          <p className="text-sm text-gray-700">
            Need help with this product? Send your message directly to admin
            support.
          </p>
          <button
            type="button"
            onClick={() => setIsChatOpen((value) => !value)}
            className="px-4 py-2 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700 transition"
          >
            Contact Support
          </button>
        </div>
        {isChatOpen && (
          <div className="border border-blue-200 bg-blue-50 rounded-lg p-3">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Message to Support Team
            </label>
            <textarea
              value={chatMessage}
              onChange={(e) => setChatMessage(e.target.value)}
              rows={3}
              className="w-full border border-gray-300 rounded p-2 text-sm"
              placeholder="Hi support, I need help with this product."
            />
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={handleSendSupportMessage}
                className="px-3 py-2 rounded bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700"
              >
                Send
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsChatOpen(false);
                  setChatMessage("");
                }}
                className="px-3 py-2 rounded bg-gray-200 text-gray-700 text-sm font-semibold hover:bg-gray-300"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <h2 className="text-xl font-semibold mb-3">Customer Comments</h2>
        <div className="space-y-3">
          {normalizedComments.map((comment, idx) => (
            <div key={idx} className="rounded-lg bg-gray-50 p-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center text-sm font-semibold">
                  {comment.buyerName.charAt(0).toUpperCase()}
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="font-medium text-gray-900">{comment.buyerName}</p>
                    <span className="text-sm text-gray-700">
                      {Number(comment.rating).toFixed(1)}
                    </span>
                    <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                  </div>
                  <p className="text-sm text-gray-700">{comment.text}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Suggested Products */}
      {products.length > 1 && (
        <div>
          <h2 className="text-2xl font-semibold mb-4">You might also like</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {products
              .filter((p) => p.id !== product.id)
              .slice(0, 3)
              .map((p) => (
                <Link
                  key={p.id}
                  to={`/products/${encodeURIComponent(p.id)}`}
                  className="bg-white shadow-md rounded-xl p-4 hover:shadow-xl transition flex flex-col"
                >
                  <div className="mb-2 rounded-lg border border-slate-100 bg-slate-50 p-2">
                    <img
                      src={p.image}
                      alt={p.name}
                      className="w-full h-40 object-contain rounded-xl"
                    />
                  </div>
                  <h3 className="font-semibold">{p.name}</h3>
                  <p className="text-gray-600 text-sm">{p.description}</p>
                  <div className="mt-2 flex items-center gap-3 text-sm font-medium text-gray-700">
                    <span className="text-gray-500">
                      {Number(p.soldCount ?? 0)} sold
                    </span>
                    <span>{Number(p.rating ?? 4.7).toFixed(1)}</span>
                    <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                  </div>
                  <p className="font-bold mt-2">₱{p.price.toLocaleString()}</p>
                </Link>
              ))}
          </div>
        </div>
      )}

    </div>
  );
}
