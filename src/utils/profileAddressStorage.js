const PROFILE_ADDRESS_KEY = "profile_address_v1";

const readStore = () => {
  try {
    return JSON.parse(localStorage.getItem(PROFILE_ADDRESS_KEY)) || {};
  } catch {
    return {};
  }
};

const writeStore = (store) => {
  localStorage.setItem(PROFILE_ADDRESS_KEY, JSON.stringify(store));
};

export const getProfileAddress = (userId) => {
  if (!userId) return null;
  const store = readStore();
  return store[String(userId)] || null;
};

export const saveProfileAddress = (userId, address) => {
  if (!userId || !address) return null;
  const store = readStore();
  const key = String(userId);
  store[key] = {
    fullName: String(address.fullName || "").trim(),
    phone: String(address.phone || "").trim(),
    address: String(address.address || "").trim(),
    city: String(address.city || "").trim(),
    province: String(address.province || "").trim(),
    zipCode: String(address.zipCode || "").trim(),
    updatedAt: new Date().toISOString(),
  };
  writeStore(store);
  return store[key];
};
