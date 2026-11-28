"use client";
import dynamic from "next/dynamic";
const Mapa = dynamic(() => import("./mapa-client"), {
  ssr: false,
  loading: () => (
    <div className="map-loading" role="status">
      Carregando o mapa do Rio…
    </div>
  ),
});
export default Mapa;
