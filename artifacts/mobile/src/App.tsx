import { Switch, Route, useLocation } from "wouter";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { CartProvider } from "@/context/CartContext";
import LoginPage from "@/pages/LoginPage";
import MenuPage from "@/pages/MenuPage";
import CartPage from "@/pages/CartPage";
import OrderConfirmPage from "@/pages/OrderConfirmPage";
import OrderHistoryPage from "@/pages/OrderHistoryPage";
import RateRestaurantPage from "@/pages/RateRestaurantPage";

const BASE = import.meta.env.BASE_URL;

function Routes() {
  const { phone } = useAuth();
  const [, navigate] = useLocation();

  if (!phone) {
    return <LoginPage />;
  }

  return (
    <Switch base={BASE.endsWith("/") ? BASE.slice(0, -1) : BASE}>
      <Route path="/menu" component={MenuPage} />
      <Route path="/cart" component={CartPage} />
      <Route path="/order-confirm/:orderId" component={OrderConfirmPage} />
      <Route path="/order-history" component={OrderHistoryPage} />
      <Route path="/rate" component={RateRestaurantPage} />
      <Route component={MenuPage} />
    </Switch>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <div className="app-container">
          <Routes />
        </div>
      </CartProvider>
    </AuthProvider>
  );
}
