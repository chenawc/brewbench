import { BrowserRouter, Route, Routes } from "react-router-dom";
import { NotFound } from "@/pages/NotFound";
import { Layout } from "@/components/layout/Layout";
import { Landing } from "@/pages/Landing";
import { Explore } from "@/pages/Explore";
import { MyEquipment } from "@/pages/MyEquipment";
import { Styleguide } from "@/pages/Styleguide";
import { Inventory } from "@/pages/Inventory";
import { Kits } from "@/pages/Kits";
import { Videos } from "@/pages/Videos";
import { CartProvider } from "@/hooks/useCart";

export default function App() {
  return (
    <CartProvider>
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Landing />} />
          <Route path="my-equipment" element={<MyEquipment />} />
          <Route path="explore" element={<Explore />} />
          <Route path="kits" element={<Kits />} />
          <Route path="videos" element={<Videos />} />
          <Route path="styleguide" element={<Styleguide />} />
          {/* Debug only: not linked anywhere. */}
          <Route path="inventory" element={<Inventory />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
    </CartProvider>
  );
}
