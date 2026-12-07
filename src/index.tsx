import { createRoot } from "react-dom/client";
import { Button, MantineProvider, createTheme } from "@mantine/core";
import "@mantine/core/styles.css";
import "react-json-view-lite/dist/index.css";

import App from "./App";

const theme = createTheme({
  primaryColor: "dark",
  components: {
    Button: Button.extend({
      styles: {
        root: { textTransform: "uppercase", letterSpacing: 0.2 },
      },
    }),
  },
});

createRoot(document.getElementById("root")!).render(
  <MantineProvider theme={theme}>
    <App />
  </MantineProvider>,
);
