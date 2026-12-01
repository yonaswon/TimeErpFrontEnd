import { useState } from "react";
import { X, Package, Ruler, Square, MapPin, AlertTriangle, ArrowDownRight } from "lucide-react";
import { Material } from "./types";
import { MaterialStatus } from "./MaterialStatus";
import ReleaseAdjustmentOverlay from "./ReleaseAdjustmentOverlay";

interface MaterialDetailsProps {
  material: Material;
  isOpen: boolean;
  onClose: () => void;
  onRefresh?: () => void;
}

export const MaterialDetails = ({
  material,
  isOpen,
  onClose,
  onRefresh,
}: MaterialDetailsProps) => {
  const [showAdjustment, setShowAdjustment] = useState(false);

  if (!isOpen) return null;

  const isLengthOrPiece = material.type === "L" || material.type === "P";

  const getRealAvailable = (m: Material): string => {
    if (m.type === 'A') return m.available;
    const dist = m.stats?.inventory_distribution;
    if (dist && typeof dist === 'object' && !Array.isArray(dist)) {
      const total = Object.values(dist).reduce((sum: number, qty) => sum + Number(qty), 0);
      return total % 1 === 0 ? String(total) : total.toFixed(3);
    }
    return m.available;
  };

  const getTypeIcon = (type: string) => {
    const icons = {
      L: <Ruler className="w-5 h-5" />,
      A: <Square className="w-5 h-5" />,
      P: <Square className="w-5 h-5" />,
    };
    return icons[type as keyof typeof icons] || <Package className="w-5 h-5" />;
  };

  const getTypeDisplay = (type: string) => {
    const types = {
      L: "Length Material",
      A: "Areal Material",
      P: "Piece Material",
    };
    return types[type as keyof typeof types] || type;
  };

  // Helper function to render inventory distribution based on material type
  const renderInventoryDistribution = () => {
    const distribution = material?.stats?.inventory_distribution;

    if (!distribution) {
      return (
        <div className="text-center py-4 text-gray-500 dark:text-gray-400">
          No inventory data available
        </div>
      );
    }

    // Areal materials (array format)
    if (Array.isArray(distribution)) {
      return (
        <div className="space-y-3">
          {distribution.map((inventory, index) => (
            <div
              key={index}
              className="flex justify-between items-center p-3 bg-gray-50 dark:bg-zinc-800 rounded-lg"
            >
              <div>
                <div className="font-medium text-gray-900 dark:text-white">
                  {inventory.inventory__name}
                </div>
                <div className="text-sm text-gray-500 dark:text-gray-400">
                  Total: {inventory.total} • Unstarted: {inventory.unstarted} •
                  Started: {inventory.started}
                </div>
              </div>
              <div
                className={`px-3 py-1 rounded-full text-xs font-medium ${inventory.unstarted === inventory.total
                  ? "bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-300"
                  : inventory.started > 0
                    ? "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/20 dark:text-yellow-300"
                    : "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300"
                  }`}
              >
                {inventory.finished > 0 ? "Partially Used" : "All Available"}
              </div>
            </div>
          ))}
        </div>
      );
    }

    // Length materials (object format)
    if (typeof distribution === "object") {
      return (
        <div className="space-y-3">
          {Object.entries(distribution).map(
            ([inventoryName, quantity]: any, index) => (
              <div
                key={index}
                className="flex justify-between items-center p-3 bg-gray-50 dark:bg-zinc-800 rounded-lg"
              >
                <div>
                  <div className="font-medium text-gray-900 dark:text-white">
                    {inventoryName}
                  </div>
                  <div className="text-sm text-gray-500 dark:text-gray-400">
                    Available: {quantity}{" "}
                    {material.type === "L" ? "meters" : "units"}
                  </div>
                </div>
                <div
                  className={`px-3 py-1 rounded-full text-xs font-medium ${parseFloat(quantity as string) > 0
                    ? "bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-300"
                    : "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300"
                    }`}
                >
                  {parseFloat(quantity as string) > 0
                    ? "Available"
                    : "Out of Stock"}
                </div>
              </div>
            )
          )}
        </div>
      );
    }

    return (
      <div className="text-center py-4 text-gray-500 dark:text-gray-400">
        Invalid inventory data format
      </div>
    );
  };

  // Helper function to render statistics based on material type
  const renderStatistics = () => {
    const stats = material?.stats;

    if (material.type === "A") {
      // Areal material stats
      return (
        <div className="grid grid-cols-2 gap-4">
          <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
            <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
              {stats?.total_pieces || 0}
            </div>
            <div className="text-sm text-blue-700 dark:text-blue-300">
              Total Pieces
            </div>
          </div>

          <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
            <div className="text-2xl font-bold text-green-600 dark:text-green-400">
              {stats?.unstarted_pieces || 0}
            </div>
            <div className="text-sm text-green-700 dark:text-green-300">
              Unstarted
            </div>
          </div>

          <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg">
            <div className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">
              {stats?.started_pieces || 0}
            </div>
            <div className="text-sm text-yellow-700 dark:text-yellow-300">
              In Progress
            </div>
          </div>

          <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
            <div className="text-2xl font-bold text-gray-600 dark:text-gray-400">
              {stats?.finished_pieces || 0}
            </div>
            <div className="text-sm text-gray-700 dark:text-gray-300">
              Finished
            </div>
          </div>
        </div>
      );
    } else {
      // Length material stats
      return (
        <div className="grid grid-cols-2 gap-4">
          <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
            <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
              {getRealAvailable(material)}
            </div>
            <div className="text-sm text-blue-700 dark:text-blue-300">
              Total Available
            </div>
          </div>

          <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
            <div className="text-2xl font-bold text-green-600 dark:text-green-400">
              {stats?.partially_available || 0}
            </div>
            <div className="text-sm text-green-700 dark:text-green-300">
              Partially Available
            </div>
          </div>
        </div>
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-zinc-900 rounded-xl shadow-xl border border-gray-200 dark:border-zinc-700 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-zinc-700">
          <div className="flex items-center space-x-3">
            <MaterialStatus material={material} size="lg" />
            <div>
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                {material.name}
              </h2>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {material.code_name || "No code name"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isLengthOrPiece && (
              <button
                onClick={() => setShowAdjustment(true)}
                className="flex items-center gap-1.5 px-3 py-2 bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800 rounded-lg text-xs font-medium hover:bg-amber-100 dark:hover:bg-amber-900/30 transition-colors"
              >
                <ArrowDownRight size={14} />
                Release Adjustment
              </button>
            )}
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-100 dark:hover:bg-zinc-800 rounded-lg transition-colors"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Basic Information */}
          <div className="grid grid-cols-2 gap-4">
            <div className="flex items-center space-x-3 p-3 bg-gray-50 dark:bg-zinc-800 rounded-lg">
              {getTypeIcon(material.type)}
              <div>
                <div className="text-sm font-medium text-gray-900 dark:text-white">
                  {getTypeDisplay(material.type)}
                </div>
                <div className="text-xs text-gray-500 dark:text-gray-400">
                  Type
                </div>
              </div>
            </div>

            <div className="flex items-center space-x-3 p-3 bg-gray-50 dark:bg-zinc-800 rounded-lg">
              <Package className="w-5 h-5" />
              <div>
                <div className="text-sm font-medium text-gray-900 dark:text-white">
                  {getRealAvailable(material)}
                </div>
                <div className="text-xs text-gray-500 dark:text-gray-400">
                  Available
                </div>
              </div>
            </div>

            {material.type === "A" && (
              <>
                <div className="flex items-center space-x-3 p-3 bg-gray-50 dark:bg-zinc-800 rounded-lg">
                  <Ruler className="w-5 h-5" />
                  <div>
                    <div className="text-sm font-medium text-gray-900 dark:text-white">
                      {material.width} × {material.height}
                    </div>
                    <div className="text-xs text-gray-500 dark:text-gray-400">
                      Dimensions
                    </div>
                  </div>
                </div>

                <div className="flex items-center space-x-3 p-3 bg-gray-50 dark:bg-zinc-800 rounded-lg">
                  <Square className="w-5 h-5" />
                  <div>
                    <div className="text-sm font-medium text-gray-900 dark:text-white">
                      {material.parsialy_available}
                    </div>
                    <div className="text-xs text-gray-500 dark:text-gray-400">
                      Total Area
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Inventory Distribution */}
          <div>
            <h3 className="flex items-center space-x-2 text-lg font-semibold text-gray-900 dark:text-white mb-4">
              <MapPin className="w-5 h-5" />
              <span>Inventory Distribution</span>
            </h3>
            {renderInventoryDistribution()}
          </div>

          {/* Statistics */}
          {renderStatistics()}

          {/* Threshold Warning */}
          {parseFloat(getRealAvailable(material)) < material.min_threshold && (
            <div className="flex items-center space-x-3 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
              <AlertTriangle className="w-5 h-5 text-red-500 dark:text-red-400" />
              <div>
                <div className="font-medium text-red-800 dark:text-red-300">
                  Low Stock Warning
                </div>
                <div className="text-sm text-red-700 dark:text-red-400">
                  Available ({getRealAvailable(material)}) is below minimum threshold (
                  {material.min_threshold})
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Release Adjustment Overlay */}
      {showAdjustment && (
        <ReleaseAdjustmentOverlay
          materialId={material.id}
          materialName={material.name}
          materialType={material.type}
          available={getRealAvailable(material)}
          onClose={() => setShowAdjustment(false)}
          onSuccess={() => {
            setShowAdjustment(false);
            onRefresh?.();
            onClose();
          }}
        />
      )}
    </div>
  );
};
