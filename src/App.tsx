/* eslint-disable */
import React from "react";
import {
  Button,
  Card,
  Group,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import {
  JsonView,
  collapseAllNested,
  defaultStyles,
} from "react-json-view-lite";

import {
  createSession,
  updateSession,
  completeSession,
  getSession,
} from "./api";
import {
  destroyDeliveryCheckout,
  replaceScriptNode,
  setupGeneralJSListeners,
} from "./utils";
import { SIWSessionDTO } from "./types";

const localStorageSessionIDKey = "ingrid-session-id";

export default function App() {
  // This is where the Delivery Checkout will get injected
  const widgetWrapperRef = React.useRef<HTMLDivElement>(null);
  // Used to show the shipping price in 'total cost' section
  const [shippingPrice, setShippingPrice] = React.useState<null | number>(null);
  // Used to show the 'cart value' in 'total cost' for the user,
  const [session, setSession] = React.useState<SIWSessionDTO | null>(null);
  // Used to show the final result after session is completed
  const [sessionResult, setSessionResult] = React.useState<
    SIWSessionDTO["result"] | null
  >(null);
  // Just to lock the buttons while requests are pending
  const [isLoading, setIsLoading] = React.useState(false);

  React.useEffect(() => {
    initDeliveryCheckout();
  }, []);

  const initDeliveryCheckout = async () => {
    // The user might leave the checkout page and come back again after some time
    // In that case, want to restore the previous session instead of creating a new one
    const existingSessionID = window.localStorage.getItem(
      localStorageSessionIDKey,
    );
    if (existingSessionID) {
      setIsLoading(true);
      try {
        const getSessionResponse = await getSession(existingSessionID);
        handleIngridInitialize(
          getSessionResponse.data.session,
          getSessionResponse.data.html_snippet,
        );
      } finally {
        setIsLoading(false);
      }
    } else {
      handleCreateSession();
    }
  };

  const handleIngridInitialize = (
    session: SIWSessionDTO,
    HTMLSnippet: string,
  ) => {
    setSession(session);
    // Injecting the HTMLSnippet into the dom will setup the app via iframes
    // and secure channels of communication between the iframes and the page
    widgetWrapperRef.current!.innerHTML = HTMLSnippet;

    // Most browsers will not automatically run an injected script
    // We have to clone it, to trick the browser into runing it
    replaceScriptNode(document.getElementById("shipwallet-container"));

    // Whenever the user selects a different shipping option,
    // we want to update the shipping price in the 'total cost' section
    window._sw!((api) => {
      api.on("data_changed", (data, meta) => {
        if (meta.price_changed) {
          setShippingPrice(data.price);
        }
      });

      // A fatal error means the widget can't recover by itself.
      // missing_session_token: the session couldn't be loaded (e.g. stale ID in localStorage),
      // so we drop the stored ID, destroy the widget and start over with a fresh session
      api.on("error", (error) => {
        if (
          error.severity === "fatal" &&
          error.type === "missing_session_token"
        ) {
          window.localStorage.removeItem(localStorageSessionIDKey);
          destroyDeliveryCheckout(() => {
            widgetWrapperRef.current!.innerHTML = "";
            handleCreateSession();
          });
        }
      });
    });

    // The function below will setup listeners that just console log the received values
    // The events include, for example, address changes or courier instructions change
    setupGeneralJSListeners();
  };

  const handleCreateSession = async () => {
    setIsLoading(true);
    try {
      const sessionResponse = await createSession();
      handleIngridInitialize(
        sessionResponse.data.session,
        sessionResponse.data.html_snippet,
      );
      // Save session ID in case user leaves the checkout without finishing the purchase
      // We will use it on next checkout init to GET session instead of CREATING a new one
      window.localStorage.setItem(
        localStorageSessionIDKey,
        sessionResponse.data.session.id,
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateSession = async () => {
    setIsLoading(true);
    try {
      // We update the session by simply adding another item to the cart and bumping the price
      const updateSessionResponse = await updateSession(session!);
      // The Widget App will receive a push event from our BE when session is updated and refresh itself automatically to reflect the updated session
      setSession(updateSessionResponse.data.session);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCompleteSession = async () => {
    setIsLoading(true);
    try {
      const sessionCompleteResponse = await completeSession(session!.id);
      // If session is completed, we need to clear the sessionID in localstorage
      // As we will need a new session on the next checkout visit
      window.localStorage.removeItem(localStorageSessionIDKey);
      // Destroy the widget before removing its container from the page
      destroyDeliveryCheckout(() => {
        widgetWrapperRef.current!.innerHTML = "";
      });
      // For demo purposes only - we render the result of the session from JSON
      setSessionResult(sessionCompleteResponse.data.session.result);
      setSession(sessionCompleteResponse.data.session);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearSession = () => {
    // For demo purposes only
    // There's usually no use case for clearing the session once it's created and not completed
    window.localStorage.removeItem(localStorageSessionIDKey);
    setShippingPrice(null);
    destroyDeliveryCheckout(() => {
      widgetWrapperRef.current!.innerHTML = "";
    });
    setSession(null);
    setSessionResult(null);
  };

  const cartValue = session?.cart.total_value;
  const currency = session?.cart.currency;

  return (
    <Stack maw={610} mx="auto" pt="md" pb="xl" px="xs" gap="md">
      <Title order={1} ta="center">
        Delivery Checkout Demo
      </Title>

      <SectionCard title="Session control">
        <Group gap="sm">
          <Button
            onClick={handleCreateSession}
            loading={isLoading}
            disabled={!!session}
          >
            Create session
          </Button>
          <Button
            onClick={handleUpdateSession}
            loading={isLoading}
            disabled={!session || session.status === "COMPLETE"}
          >
            Update session
          </Button>
          <Button
            onClick={handleClearSession}
            loading={isLoading}
            disabled={!session}
          >
            Clear session
          </Button>
        </Group>
      </SectionCard>

      <div ref={widgetWrapperRef} />

      {/* Note that all prices in Ingrid are handled in cents, meaning price '20000' represents $200.00 */}
      <SectionCard
        title="Summary"
        action={
          <Button
            onClick={handleCompleteSession}
            loading={isLoading}
            disabled={!session || session.status === "COMPLETE"}
          >
            Complete session
          </Button>
        }
      >
        <SimpleGrid cols={3}>
          <Stat
            label="Subtotal"
            value={cartValue ? cartValue / 100 : null}
            currency={currency}
          />
          <Stat
            label="Shipping fee"
            value={shippingPrice === null ? null : shippingPrice / 100}
            currency={currency}
          />
          <Stat
            label="Total"
            value={
              cartValue && shippingPrice !== null
                ? (cartValue + shippingPrice) / 100
                : null
            }
            currency={currency}
          />
        </SimpleGrid>
      </SectionCard>

      {sessionResult && (
        <SectionCard title="Session result">
          <JsonView
            data={sessionResult}
            shouldExpandNode={collapseAllNested}
            style={defaultStyles}
          />
        </SectionCard>
      )}
    </Stack>
  );
}

function SectionCard({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Card withBorder radius="md" padding="lg">
      <Card.Section withBorder inheritPadding py="sm" mb="md">
        <Group justify="space-between">
          <Text fw={500}>{title}</Text>
          {action}
        </Group>
      </Card.Section>
      {children}
    </Card>
  );
}

function Stat({
  label,
  value,
  currency,
}: {
  label: string;
  value: number | null;
  currency?: string;
}) {
  return (
    <Stack gap={4} align="center">
      <Text size="sm" c="dimmed">
        {label}
      </Text>
      <Text size="xl" fw={500}>
        {value === null ? "-" : `${value} ${currency ?? ""}`}
      </Text>
    </Stack>
  );
}
