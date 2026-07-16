"use client";

import AppModal from '../../../../components/Modal/Modal';
import { getAvailableTargetUnits, convertQuantity, isCrossTypeConversion } from '../../../utils/unitConversion';
import { formatQuantityAsFraction } from '../../../utils/parseQuantity';
import styles from '../styles.module.scss';

interface ConvertUnitModalProps {
  open: boolean;
  ingredientName: string;
  quantity: number;
  unit: string;
  onClose: () => void;
  onConvert: (unit: string) => void;
}

export default function ConvertUnitModal({
  open,
  ingredientName,
  quantity,
  unit,
  onClose,
  onConvert,
}: ConvertUnitModalProps) {
  const targetUnits = getAvailableTargetUnits(unit, ingredientName);

  return (
    <AppModal open={open} onClose={onClose} width="min(420px, calc(100% - 24px))">
      <h3 className={styles.convertModalTitle}>Convert {ingredientName}</h3>
      <p className={styles.convertModalCurrent}>
        Currently {formatQuantityAsFraction(quantity, unit)} {unit}
      </p>
      <div className={styles.convertOptions}>
        {targetUnits.map((targetUnit) => {
          const converted = convertQuantity(quantity, unit, targetUnit, ingredientName);
          if (converted === null) return null;

          return (
            <button
              key={targetUnit}
              type="button"
              className={styles.convertOptionButton}
              onClick={() => onConvert(targetUnit)}
            >
              {formatQuantityAsFraction(converted, targetUnit)} {targetUnit}
              {isCrossTypeConversion(unit, targetUnit) && (
                <span className={styles.convertApprox}> (approx.)</span>
              )}
            </button>
          );
        })}
      </div>
      <button type="button" className={styles.convertCancelButton} onClick={onClose}>
        Cancel
      </button>
    </AppModal>
  );
}
