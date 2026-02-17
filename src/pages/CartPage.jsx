import React, { useState, useEffect, useCallback } from "react";
import { useToast } from "../components/toast-context";
import BackButton from "../components/BackButton";
import { readCart, writeCart, clearCart } from "../utils/cartStorage";
import { supabase } from "../utils/supabase";
import { logCartEvent } from "../utils/cartEvents";
import { ensureOrderMeta } from "../utils/orderMeta";
import { getProfileAddress } from "../utils/profileAddressStorage";

export default function CartPage({ user }) {
  const [cartItems, setCartItems] = useState([]);
  const [discountCode, setDiscountCode] = useState("");
  const [discountAmount, setDiscountAmount] = useState(0);
  const [total, setTotal] = useState(0);
  const [savedAddress, setSavedAddress] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState("");
  const { showToast } = useToast();
  const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  // Compute total dynamically
  const computeTotal = useCallback((items) => {
    const subtotal = items.reduce(
      (acc, item) => acc + item.price * (item.quantity || 1),
      0,
    );
    return subtotal - discountAmount;
  }, [discountAmount]);

  useEffect(() => {
    const cart = readCart(user);
    setCartItems(cart);
    setTotal(computeTotal(cart));
  }, [user, computeTotal]);

  const loadSavedAddress = useCallback(async () => {
    if (!user?.id) {
      setSavedAddress(null);
      return;
    }

    try {
      const { data: recentDelivery, error: deliveryError } = await supabase
        .from("order_delivery_details")
        .select("full_name, phone, address, city, province, zip_code, orders!inner(user_id)")
        .eq("orders.user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!deliveryError && recentDelivery) {
        setSavedAddress({
          fullName: recentDelivery.full_name || "",
          phone: recentDelivery.phone || "",
          address: recentDelivery.address || "",
          city: recentDelivery.city || "",
          province: recentDelivery.province || "",
          zipCode: recentDelivery.zip_code || "",
        });
        return;
      }

      const storedAddress = getProfileAddress(user.id);
      if (
        storedAddress?.fullName &&
        storedAddress?.phone &&
        storedAddress?.address &&
        storedAddress?.city &&
        storedAddress?.province &&
        storedAddress?.zipCode
      ) {
        setSavedAddress(storedAddress);
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();

      const profileAddress = {
        fullName:
          profile?.full_name ||
          user?.user_metadata?.full_name ||
          user?.user_metadata?.name ||
          "",
        phone: profile?.phone || "",
        address: profile?.address || "",
        city: profile?.city || "",
        province: profile?.province || "",
        zipCode: profile?.zip_code || profile?.zipcode || "",
      };

      const hasCompleteAddress =
        profileAddress.fullName &&
        profileAddress.phone &&
        profileAddress.address &&
        profileAddress.city &&
        profileAddress.province &&
        profileAddress.zipCode;

      setSavedAddress(hasCompleteAddress ? profileAddress : null);
    } catch (error) {
      console.error("Failed to load saved address:", error);
      setSavedAddress(null);
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setSavedAddress(null);
      setPaymentMethod("");
      return;
    }

    loadSavedAddress();
  }, [user, loadSavedAddress]);

  const updateCart = (updatedCart) => {
    setCartItems(updatedCart);
    writeCart(user, updatedCart);
    setTotal(computeTotal(updatedCart));
  };

  const handleQuantityChange = (index, delta) => {
    const updatedCart = [...cartItems];
    const previousQuantity = Number(updatedCart[index].quantity || 1);
    const availableStock = Number(updatedCart[index].stock ?? 20);

    if (delta > 0 && availableStock > 0 && previousQuantity >= availableStock) {
      showToast("Cannot add more than available stock.");
      return;
    }

    if (!updatedCart[index].quantity) updatedCart[index].quantity = 1;
    updatedCart[index].quantity += delta;
    if (updatedCart[index].quantity < 1) updatedCart[index].quantity = 1;

    logCartEvent({
      user,
      productId: updatedCart[index].id,
      eventType: delta > 0 ? "add" : "remove",
      quantity: Math.abs(delta),
      previousQuantity,
    });

    updateCart(updatedCart);
  };

  const handleRemoveItem = (index) => {
    const updatedCart = [...cartItems];
    const removedItem = updatedCart[index];
    updatedCart.splice(index, 1);

    if (removedItem) {
      logCartEvent({
        user,
        productId: removedItem.id,
        eventType: "remove",
        quantity: Number(removedItem.quantity || 1),
        previousQuantity: Number(removedItem.quantity || 1),
      });
    }

    updateCart(updatedCart);
  };

  const applyDiscount = () => {
   if (discountCode.toUpperCase() === "FRANCISPOGI") {
      const subtotal = cartItems.reduce(
        (acc, item) => acc + item.price * (item.quantity || 1),
        0,
      );
      setDiscountAmount(subtotal); // 100% discount
      setTotal(0);
      showToast("Discount applied! You pay ₱0.00");
    } else {
      setDiscountAmount(0);
      showToast("Invalid discount code");
      setTotal(computeTotal(cartItems));
   }
  };

  const isCheckoutFormValid = Boolean(paymentMethod.trim());
  const canCheckout = Boolean(user && isCheckoutFormValid && cartItems.length > 0);

  const handleCheckout = async () => {
    if (cartItems.length === 0) return;
    if (!user) {
      showToast("Log in first to continue checkout.");
      return;
    }
    if (!isCheckoutFormValid) {
      showToast("Payment method is required.");
      return;
    }

    const cartCandidates = cartItems.map((item) => ({
      id: String(item.id ?? ""),
      quantity: Number(item.quantity || 1),
      price: Number(item.price || 0),
    }));

    const uuidCandidates = [
      ...new Set(
        cartCandidates
          .map((item) => item.id)
          .filter((id) => uuidPattern.test(id)),
      ),
    ];

    if (uuidCandidates.length === 0) {
      showToast("Cart items are invalid. Please re-add products before checkout.");
      return;
    }

    const { data: existingProducts, error: productsError } = await supabase
      .from("products")
      .select("id, stock")
      .in("id", uuidCandidates);

    if (productsError) {
      console.error("Error validating cart products:", productsError);
      showToast("Checkout failed. Could not validate cart items.");
      return;
    }

    const productById = Object.fromEntries(
      (existingProducts || []).map((product) => [
        String(product.id),
        product,
      ]),
    );

    let stockAdjusted = false;
    const checkoutItems = cartCandidates
      .map((item) => {
        const product = productById[item.id];
        if (!product) return null;

        const availableStock = Number(product.stock ?? 20);
        if (availableStock <= 0) {
          stockAdjusted = true;
          return null;
        }

        const adjustedQuantity = Math.min(item.quantity, availableStock);
        if (adjustedQuantity < item.quantity) {
          stockAdjusted = true;
        }

        return {
          ...item,
          quantity: adjustedQuantity,
        };
      })
      .filter(Boolean);

    const validCartItems = cartItems
      .map((item) => {
        const product = productById[String(item.id ?? "")];
        if (!product) return null;

        const availableStock = Number(product.stock ?? 20);
        if (availableStock <= 0) return null;

        return {
          ...item,
          quantity: Math.min(Number(item.quantity || 1), availableStock),
        };
      })
      .filter(Boolean);

    if (checkoutItems.length === 0) {
      showToast("Products in your cart are no longer available.");
      return;
    }

    if (checkoutItems.length < cartCandidates.length || stockAdjusted) {
      updateCart(validCartItems);
      showToast("Some items were adjusted based on current stock.");
    }

    const subtotal = checkoutItems.reduce(
      (acc, item) => acc + item.price * item.quantity,
      0,
    );
    const orderTotal = Math.max(0, subtotal - discountAmount);

    const { data: orderData, error: orderError } = await supabase
      .from("orders")
      .insert([
        {
          user_id: user.id,
          total: orderTotal,
        },
      ])
      .select("id")
      .single();

    if (orderError || !orderData?.id) {
      console.error("Error creating order:", orderError);
      showToast("Checkout failed. Could not save order.");
      return;
    }

    const fallbackAddress = savedAddress || {
      fullName:
        user?.user_metadata?.full_name ||
        user?.user_metadata?.name ||
        user?.email?.split("@")[0] ||
        "Customer",
      phone: "",
      address: "",
      city: "",
      province: "",
      zipCode: "",
    };

    const { error: deliveryError } = await supabase
      .from("order_delivery_details")
      .upsert(
        [
          {
            order_id: orderData.id,
            full_name: fallbackAddress.fullName,
            phone: fallbackAddress.phone,
            address: fallbackAddress.address,
            city: fallbackAddress.city,
            province: fallbackAddress.province,
            zip_code: fallbackAddress.zipCode,
            payment_method: paymentMethod,
          },
        ],
        { onConflict: "order_id" },
      );

    if (deliveryError) {
      console.error("Error saving delivery details:", deliveryError);
    }

    if (checkoutItems.length > 0) {
      const orderItemsPayload = checkoutItems.map((item) => ({
        order_id: orderData.id,
        product_id: item.id,
        quantity: item.quantity,
        price: item.price,
      }));

      const { error: itemsError } = await supabase
        .from("order_items")
        .insert(orderItemsPayload);

      if (itemsError) {
        console.error("Error creating order items:", itemsError);
        showToast(
          "Checkout saved, but some order items were not recorded correctly.",
        );
      }

      const stockUpdateResults = await Promise.all(
        checkoutItems.map((item) => {
          const currentStock = Number(productById[item.id]?.stock ?? 20);
          const nextStock = Math.max(0, currentStock - Number(item.quantity || 0));

          return supabase
            .from("products")
            .update({ stock: nextStock })
            .eq("id", item.id);
        }),
      );

      const stockUpdateError = stockUpdateResults.find((result) => result.error);
      if (stockUpdateError?.error) {
        console.error("Error updating stock after checkout:", stockUpdateError.error);
      }
    }
    const orderMeta = ensureOrderMeta({
      orderId: orderData.id,
      userId: user.id,
      customerEmail: user.email,
      createdAt: new Date().toISOString(),
    });
    showToast(
      `Checkout successful! Confirmation email sent. Tracking: ${orderMeta?.trackingNumber || "Pending"}`,
    );

    import("canvas-confetti").then((confetti) => {
      confetti.default({
        particleCount: 100,
        spread: 100,
        origin: { y: 0.6 },
      });
    });

    // Clear cart after checkout
    clearCart(user);
    setCartItems([]);
    setTotal(0);
    setDiscountAmount(0);
    setDiscountCode("");
    setPaymentMethod("");
    loadSavedAddress();
  };

  const handleClearCart = () => {
    clearCart(user);
    setCartItems([]);
    setTotal(0);
    setDiscountAmount(0);
    setDiscountCode("");
    setPaymentMethod("");
    showToast("Cart cleared!");
  };

  return (
    <div className="flex flex-col lg:flex-row max-w-7xl mx-auto p-6 gap-6">
      {/* Cart Items */}
      <div className="flex-1 space-y-4">
        <BackButton fallbackTo="/products" label="Back" />
        <h1 className="text-3xl font-bold mb-6">Shopping Cart</h1>

        {cartItems.length === 0 ? (
          <p className="text-gray-500">Your cart is currently empty.</p>
        ) : (
          cartItems.map((item, idx) => (
            <div
              key={idx}
              className="flex items-center bg-gray-50 rounded-2xl p-4 shadow-sm hover:shadow-md transition"
            >
              <img
                src={item.image}
                alt={item.name}
                className="w-24 h-24 object-contain rounded-xl border border-slate-200 bg-white p-1 mr-4"
              />
              <div className="flex-1">
                <h2 className="font-semibold text-lg">{item.name}</h2>
                <p className="text-gray-600">{item.description}</p>
                {(item.selectedSize || item.selectedVariation) && (
                  <p className="text-xs text-gray-500 mt-1">
                    Size: {item.selectedSize || "Standard"} | Variation:{" "}
                    {item.selectedVariation || "Default"}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 mx-4">
                <button
                  onClick={() => handleQuantityChange(idx, -1)}
                  className="w-8 h-8 bg-gray-200 rounded-full font-bold hover:bg-gray-300 transition"
                >
                  -
                </button>
                <span className="w-6 text-center">{item.quantity || 1}</span>
                <button
                  onClick={() => handleQuantityChange(idx, 1)}
                  disabled={
                    Number(item.stock ?? 20) > 0 &&
                    Number(item.quantity || 1) >= Number(item.stock || 20)
                  }
                  className="w-8 h-8 bg-gray-200 rounded-full font-bold hover:bg-gray-300 transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  +
                </button>
              </div>
              <p className="font-bold text-lg w-24 text-right">
                ₱{(item.price * (item.quantity || 1)).toLocaleString()}
              </p>
              <button
                onClick={() => handleRemoveItem(idx)}
                className="ml-4 text-red-500 font-bold hover:text-red-700 transition"
              >
                ×
              </button>
            </div>
          ))
        )}
      </div>

      {/* Checkout Sidebar */}
      {cartItems.length > 0 && (
        <div className="lg:w-96 bg-white rounded-2xl p-6 shadow-lg sticky top-6 h-fit">
          <h2 className="text-xl font-semibold mb-4">Order Summary</h2>

          <div className="mb-5">
            <h3 className="font-semibold mb-2">Payment Options</h3>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full border border-gray-300 rounded px-2 py-2 bg-white"
            >
              <option value="">Select Payment Method</option>
              <option value="Cash on Delivery">Cash on Delivery</option>
              <option value="GCash">GCash</option>
            </select>
          </div>

          {/* Discount code */}
          <div className="mb-4">
            <label className="block mb-1 font-medium">Discount Code</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={discountCode}
                onChange={(e) => setDiscountCode(e.target.value)}
                placeholder="Enter code"
                className="flex-1 border border-gray-300 rounded px-2 py-1"
              />
              <button
                onClick={applyDiscount}
                className="bg-black text-white px-4 py-1 rounded hover:opacity-90 transition"
              >
                Apply
              </button>
            </div>
          </div>

          <div className="flex justify-between mb-2 text-gray-600">
            <span>Subtotal</span>
            <span>
              ₱
              {cartItems
                .reduce(
                  (acc, item) => acc + item.price * (item.quantity || 1),
                  0,
                )
                .toLocaleString()}
            </span>
          </div>
          <div className="flex justify-between mb-4 text-gray-600">
            <span>Shipping</span>
            <span>₱0</span>
          </div>
          {discountAmount > 0 && (
            <div className="flex justify-between mb-2 text-green-600 font-semibold">
              <span>Discount ({discountCode.toUpperCase()})</span>
              <span>-₱{discountAmount.toLocaleString()}</span>
            </div>
          )}
          <hr className="border-gray-300 mb-4" />
          <div className="flex justify-between font-bold text-lg mb-6">
            <span>Total</span>
            <span>₱{total.toLocaleString()}</span>
          </div>

          {/* Checkout + Clear Cart Buttons */}
          <div className="flex flex-col gap-3">
            {!user && (
              <p className="text-sm font-medium text-red-600">
                Log in first before checkout.
              </p>
            )}
            {user && !isCheckoutFormValid && (
              <p className="text-sm font-medium text-amber-700">
                Select a payment method to place order.
              </p>
            )}
            <button
              onClick={handleCheckout}
              disabled={!canCheckout}
              className="w-full bg-green-600 text-white py-3 rounded-xl font-semibold hover:bg-green-700 transition disabled:bg-gray-400 disabled:cursor-not-allowed"
            >
              {user ? "Continue to Checkout" : "Log in first"}
            </button>

            <button
              onClick={handleClearCart}
              className="w-full bg-red-600 text-white py-3 rounded-xl font-semibold hover:bg-red-700 transition"
            >
              Clear Cart
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
