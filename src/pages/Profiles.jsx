import { useState, useEffect, useMemo } from "react";
import { supabase } from "../utils/supabase";
import { ensureOrderMeta } from "../utils/orderMeta";
import { useToast } from "../components/toast-context";
import {
  getProfileAddress,
  saveProfileAddress,
} from "../utils/profileAddressStorage";

const Profile = ({ user }) => {
  const [profile, setProfile] = useState(null);
  const [orders, setOrders] = useState([]);
  const [savingAddress, setSavingAddress] = useState(false);
  const [addressForm, setAddressForm] = useState({
    fullName: "",
    phone: "",
    address: "",
    city: "",
    province: "",
    zipCode: "",
  });
  const { showToast } = useToast();

  useEffect(() => {
    if (user) {
      const fetchProfile = async () => {
        const { data } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", user.id)
          .single();
        setProfile(data);
        const storedAddress = getProfileAddress(user.id);
        setAddressForm({
          fullName: storedAddress?.fullName ||
            data?.full_name ||
            user?.user_metadata?.full_name ||
            user?.user_metadata?.name ||
            "",
          phone: storedAddress?.phone || data?.phone || "",
          address: storedAddress?.address || data?.address || "",
          city: storedAddress?.city || data?.city || "",
          province: storedAddress?.province || data?.province || "",
          zipCode: storedAddress?.zipCode || data?.zip_code || data?.zipcode || "",
        });
      };
      const fetchOrders = async () => {
        const { data } = await supabase
          .from("orders")
          .select("*, order_items(*)")
          .eq("user_id", user.id);
        setOrders(data || []);
      };
      fetchProfile();
      fetchOrders();
    }
  }, [user]);

  const orderMetaById = useMemo(() => {
    if (!user || orders.length === 0) return {};
    const mapped = {};
    orders.forEach((order) => {
      const meta = ensureOrderMeta({
        orderId: order.id,
        userId: user.id,
        customerEmail: user.email,
        createdAt: order.created_at,
      });
      mapped[String(order.id)] = meta;
    });
    return mapped;
  }, [orders, user]);

  const handleAddressChange = (field, value) => {
    setAddressForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSaveAddress = async () => {
    if (!user) return;

    const basePayload = {
      id: user.id,
      full_name:
        addressForm.fullName ||
        user?.user_metadata?.full_name ||
        user?.user_metadata?.name ||
        user.email?.split("@")[0] ||
        "Customer",
      role: profile?.role || "customer",
    };

    const payload = {
      ...basePayload,
      phone: addressForm.phone,
      address: addressForm.address,
      city: addressForm.city,
      province: addressForm.province,
      zip_code: addressForm.zipCode,
    };

    setSavingAddress(true);
    let { error, data } = await supabase
      .from("profiles")
      .upsert([payload], { onConflict: "id" })
      .select("*")
      .maybeSingle();

    if (
      error &&
      (String(error.message).includes("phone") ||
        String(error.message).includes("address") ||
        String(error.message).includes("city") ||
        String(error.message).includes("province") ||
        String(error.message).includes("zip"))
    ) {
      const retry = await supabase
        .from("profiles")
        .upsert([basePayload], { onConflict: "id" })
        .select("*")
        .maybeSingle();

      error = retry.error;
      data = retry.data;
    }

    setSavingAddress(false);

    if (error) {
      showToast(`Failed to save address: ${error.message}`);
      return;
    }

    saveProfileAddress(user.id, addressForm);
    if (data) setProfile(data);
    showToast("Address saved successfully.");
  };

  if (!user) return <p>Please log in.</p>;

  return (
    <div className="container mx-auto p-4">
      <h1 className="text-3xl font-bold mb-4">Your Profile</h1>
      {profile && (
        <div className="card bg-white p-4 mb-8">
          <p>
            <strong>Name:</strong> {profile.full_name}
          </p>
          <p>
            <strong>Email:</strong> {user.email}
          </p>
          <p>
            <strong>Role:</strong> {profile.role}
          </p>
        </div>
      )}
      <div className="card bg-white p-4 mb-8">
        <h2 className="text-xl font-semibold mb-3">Saved Delivery Address</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            value={addressForm.fullName}
            onChange={(e) => handleAddressChange("fullName", e.target.value)}
            placeholder="Full Name"
            className="w-full border border-gray-300 rounded px-3 py-2"
          />
          <input
            type="text"
            value={addressForm.phone}
            onChange={(e) => handleAddressChange("phone", e.target.value)}
            placeholder="Phone Number"
            className="w-full border border-gray-300 rounded px-3 py-2"
          />
          <input
            type="text"
            value={addressForm.address}
            onChange={(e) => handleAddressChange("address", e.target.value)}
            placeholder="Street Address"
            className="w-full border border-gray-300 rounded px-3 py-2 sm:col-span-2"
          />
          <input
            type="text"
            value={addressForm.city}
            onChange={(e) => handleAddressChange("city", e.target.value)}
            placeholder="City / Municipality"
            className="w-full border border-gray-300 rounded px-3 py-2"
          />
          <input
            type="text"
            value={addressForm.province}
            onChange={(e) => handleAddressChange("province", e.target.value)}
            placeholder="Province"
            className="w-full border border-gray-300 rounded px-3 py-2"
          />
          <input
            type="text"
            value={addressForm.zipCode}
            onChange={(e) => handleAddressChange("zipCode", e.target.value)}
            placeholder="ZIP Code"
            className="w-full border border-gray-300 rounded px-3 py-2 sm:col-span-2"
          />
        </div>
        <button
          type="button"
          onClick={handleSaveAddress}
          disabled={savingAddress}
          className="mt-3 rounded bg-slate-900 px-4 py-2 text-white text-sm font-semibold hover:bg-slate-700 transition disabled:opacity-50"
        >
          {savingAddress ? "Saving..." : "Save Address"}
        </button>
      </div>
      <h2 className="text-2xl font-bold mb-4">Order History</h2>
      {orders.length === 0 ? (
        <p>No orders yet.</p>
      ) : (
        orders.map((order) => (
          <div key={order.id} className="card bg-white p-4 mb-4">
            {(() => {
              const meta = orderMetaById[String(order.id)];
              return (
                <>
            <p>
              <strong>Order ID:</strong> {order.id}
            </p>
            <p>
              <strong>Total:</strong> PHP {Number(order.total || 0).toFixed(2)}
            </p>
            <p>
              <strong>Status:</strong>{" "}
              <span className="order-status">{order.status || "Completed"}</span>
            </p>
            <p>
              <strong>Order Confirmation Email:</strong>{" "}
              Sent to {meta?.customerEmail || user.email}
              {meta?.emailSentAt
                ? ` on ${new Date(meta.emailSentAt).toLocaleString()}`
                : ""}
            </p>
            <p>
              <strong>Tracking Number:</strong>{" "}
              <span className="font-mono">{meta?.trackingNumber || "Pending"}</span>
            </p>
            <p>
              <strong>Tracking Status:</strong> {meta?.trackingStatus || "Order Placed"}
            </p>
            <ul>
              {order.order_items.map((item) => (
                <li key={item.id}>
                  {item.quantity}x {item.product_id} - PHP {Number(item.price || 0).toFixed(2)}
                </li>
              ))}
            </ul>
                </>
              );
            })()}
          </div>
        ))
      )}
    </div>
  );
};

export default Profile;
