const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export type Category = {
  _id: string;
  name: string;
  slug: string;
};

export type PhoneCheckResult =
  | { exists: false; phone: string }
  | {
      exists: true;
      phone: string;
      partnerName: string;
      businessCount: number;
    };

export type RegisteredBusiness = {
  id: string;
  name: string;
  slug: string;
  city: string;
  logoUrl: string;
  status: string;
  partnerId: string;
  partnerName: string;
  phone: string;
  address?: string;
  location?: { lat: number; lng: number };
};

async function readError(res: Response) {
  try {
    const data = (await res.json()) as { message?: string | string[] };
    if (Array.isArray(data.message)) return data.message.join(", ");
    if (data.message) return data.message;
  } catch {
    /* ignore */
  }
  return `Request failed (${res.status})`;
}

export async function fetchCategories(): Promise<Category[]> {
  const res = await fetch(`${API_URL}/categories`, { cache: "no-store" });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function checkPhone(phone: string): Promise<PhoneCheckResult> {
  const res = await fetch(
    `${API_URL}/businesses/check-phone?phone=${encodeURIComponent(phone)}`,
    { cache: "no-store" },
  );
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

export async function registerBusiness(
  form: FormData,
): Promise<RegisteredBusiness> {
  const res = await fetch(`${API_URL}/businesses/register`, {
    method: "POST",
    body: form,
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}
