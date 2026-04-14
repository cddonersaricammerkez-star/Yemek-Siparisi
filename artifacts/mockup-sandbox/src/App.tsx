import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Router, Route, Switch, Redirect } from "wouter";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { CartProvider } from "@/context/CartContext";
import Login from "@/pages/login";
import Menu from "@/pages/menu";
import CartPage from "@/pages/cart";
import OrderStatus from "@/pages/order-status";
import OrderHistory from "@/pages/order-history";
import Rate from "@/pages/rate";
import TableMenu from "@/pages/table-menu";

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 2 } },
});

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function AppRoutes() {
  const { phone } = useAuth();

  return (
    <Router base={BASE}>
      <Switch>
        {/* Public QR table menu — no login required */}
        <Route path="/masa" component={TableMenu} />
        <Route path="/masa/" component={TableMenu} />

        {/* Auth-gated delivery app */}
        {!phone ? (
          <>
            <Route path="/" component={Login} />
            <Route>{() => <Redirect to="/" />}</Route>
          </>
        ) : (
          <>
            <Route path="/" component={() => <Redirect to="/menu" />} />
            <Route path="/menu" component={Menu} />
            <Route path="/sepet" component={CartPage} />
            <Route path="/siparis/:id" component={OrderStatus} />
            <Route path="/gecmis" component={OrderHistory} />
            <Route path="/puan/:orderId" component={Rate} />
            <Route>{() => <Redirect to="/menu" />}</Route>
          </>
        )}
      </Switch>
    </Router>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <CartProvider>
          <AppRoutes />
        </CartProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
