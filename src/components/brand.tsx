import horizon from "@/assets/brand/horizon.png.asset.json";
import mark from "@/assets/brand/mark.png.asset.json";

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <img
      src={compact ? mark.url : horizon.url}
      alt="RELESTA AI"
      className={compact ? "h-10 w-10 object-contain" : "h-12 w-44 object-contain object-left"}
    />
  );
}
