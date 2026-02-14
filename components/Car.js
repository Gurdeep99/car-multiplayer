import { getCarSpecs } from "@/context/carSpecs";
import React, { useState, useEffect } from "react";

const Car = ({ className, style, ...props }) => {
  const currentCar = getCarSpecs();

  // Use provided className or fallback to current player's car type
  // Use provided style or fallback to empty (though usually style is passed for positioning)
  const finalClassName = className ? `car ${className}` : `car ${currentCar.id}`;

  return (
    <>
      <div {...props} className={finalClassName} style={style}></div>
    </>
  );
};

export default Car;
