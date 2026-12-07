import axios from "axios";
import { SIWSessionDTO } from "./types";

// Calls go to our demo backend (server/index.ts), which adds the private key and forwards
// them to Ingrid's SIW API. Your actual setup should look similar - call SIW from your
// backend, never directly from FE, in order not to expose the private key.
const serviceURL = "/api";

// A mocked cart - in a real shop this comes from your backend
const demoCart = {
  total_value: 10000,
  currency: "SEK",
  items: [
    {
      sku: "demo-item-1",
      name: "Demo item",
      quantity: 1,
      price: 10000,
    },
  ],
};

type SessionResponse = { session: SIWSessionDTO; html_snippet: string };

// Creates a session with a basic cart
export const createSession = () =>
  axios.post<SessionResponse>(`${serviceURL}/session.create`, {
    purchase_country: "SE",
    purchase_currency: "SEK",
    locales: ["en-US"],
    cart: demoCart,
  });

// Returns an existing session
export const getSession = (sessionID: string) =>
  axios.get<SessionResponse>(`${serviceURL}/session.get`, {
    params: {
      id: sessionID,
    },
  });

// Adds a new product to the cart and bumps the price
export const updateSession = (session: SIWSessionDTO) => {
  const addedItemPrice = 5000;
  const itemNumber = session.cart.items.length + 1;

  return axios.post<SessionResponse>(`${serviceURL}/session.update`, {
    id: session.id,
    cart: {
      ...session.cart,
      total_value: session.cart.total_value + addedItemPrice,
      items: [
        ...session.cart.items,
        {
          sku: `demo-item-${itemNumber}`,
          name: `Demo item ${itemNumber}`,
          quantity: 1,
          price: addedItemPrice,
        },
      ],
    },
  });
};

// Completes a session
export const completeSession = (sessionID: string) =>
  axios.post<{ tos_id: string; session: SIWSessionDTO }>(
    `${serviceURL}/session.complete`,
    {
      id: sessionID,
      customer: {
        address: {
          name: "Ingrid Tester",
          address_lines: ["Industrigatan 1"],
          city: "Stockholm",
          postal_code: "11234",
          country: "SE",
        },
        phone: "518221",
        email: "test@ingrid.com",
      },
    },
  );
