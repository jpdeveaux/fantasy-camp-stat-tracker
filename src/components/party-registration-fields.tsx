"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/field";

type PartyRegistrationFieldsProps = {
  heroCount: number;
  startingPoints: number;
  statMin: number;
  statMax: number;
};

type HeroErrorMap = Record<number, string>;

export function PartyRegistrationFields({
  heroCount,
  startingPoints,
  statMin,
  statMax,
}: PartyRegistrationFieldsProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const [errors, setErrors] = useState<HeroErrorMap>({});
  const statDefaults = useMemo(
    () => defaultStatSplit(startingPoints, statMin, statMax),
    [startingPoints, statMin, statMax],
  );

  const heroStatsSchema = useMemo(
    () =>
      z
        .object({
          health: z.coerce
            .number()
            .int()
            .min(statMin, `Each stat must be at least ${statMin}.`)
            .max(statMax, `Each stat must be no more than ${statMax}.`),
          attack: z.coerce
            .number()
            .int()
            .min(statMin, `Each stat must be at least ${statMin}.`)
            .max(statMax, `Each stat must be no more than ${statMax}.`),
        })
        .refine((value) => value.health + value.attack === startingPoints, {
          message: `Health and attack must add up to ${startingPoints}.`,
          path: ["attack"],
        }),
    [startingPoints, statMax, statMin],
  );

  function validateHero(index: number) {
    const healthInput = inputRefs.current[`health_${index}`];
    const attackInput = inputRefs.current[`attack_${index}`];
    if (!healthInput || !attackInput) return true;

    const result = heroStatsSchema.safeParse({
      health: healthInput.value,
      attack: attackInput.value,
    });
    const message = result.success ? "" : (result.error.issues[0]?.message ?? "Invalid hero stats.");

    healthInput.setCustomValidity(message);
    attackInput.setCustomValidity(message);
    setErrors((current) => {
      if (current[index] === message) return current;
      const next = { ...current };
      if (message) next[index] = message;
      else delete next[index];
      return next;
    });

    return result.success;
  }

  useEffect(() => {
    const form = rootRef.current?.closest("form");
    if (!form) return;

    const handleSubmit = (event: SubmitEvent) => {
      const valid = Array.from({ length: heroCount }, (_, index) => validateHero(index)).every(Boolean);
      if (!valid) {
        event.preventDefault();
        form.reportValidity();
      }
    };

    form.addEventListener("submit", handleSubmit);
    return () => form.removeEventListener("submit", handleSubmit);
  });

  return (
    <div ref={rootRef} className="stack">
      <div className="field-grid">
        <Label htmlFor="partyName">Party name</Label>
        <Input id="partyName" name="partyName" required />
      </div>
      <div className="hero-registration-grid">
        {Array.from({ length: heroCount }, (_, index) => (
          <Card key={index}>
            <CardHeader>
              <CardTitle>Hero {index + 1}</CardTitle>
              <CardDescription>
                {startingPoints} points total, {statMin}-{statMax} per stat
              </CardDescription>
            </CardHeader>
            <CardContent className="stack">
              <div className="field-grid">
                <Label htmlFor={`heroName_${index}`}>Name</Label>
                <Input id={`heroName_${index}`} name={`heroName_${index}`} required />
              </div>
              <div className="two-column">
                <div className="field-grid">
                  <Label htmlFor={`heroHealth_${index}`}>Health</Label>
                  <Input
                    id={`heroHealth_${index}`}
                    ref={(element) => {
                      inputRefs.current[`health_${index}`] = element;
                    }}
                    name={`heroHealth_${index}`}
                    type="number"
                    min={statMin}
                    max={statMax}
                    defaultValue={statDefaults.health}
                    onBlur={() => validateHero(index)}
                    required
                  />
                </div>
                <div className="field-grid">
                  <Label htmlFor={`heroAttack_${index}`}>Attack</Label>
                  <Input
                    id={`heroAttack_${index}`}
                    ref={(element) => {
                      inputRefs.current[`attack_${index}`] = element;
                    }}
                    name={`heroAttack_${index}`}
                    type="number"
                    min={statMin}
                    max={statMax}
                    defaultValue={statDefaults.attack}
                    onBlur={() => validateHero(index)}
                    required
                  />
                </div>
              </div>
              {errors[index] ? <p className="field-error">{errors[index]}</p> : null}
              <div className="field-grid">
                <Label htmlFor={`heroPhoto_${index}`}>Photo</Label>
                <Input
                  id={`heroPhoto_${index}`}
                  name={`heroPhoto_${index}`}
                  type="file"
                  accept="image/*"
                  capture="environment"
                />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

function defaultStatSplit(startingPoints: number, statMin: number, statMax: number) {
  let health = Math.floor(startingPoints / 2);
  health = Math.min(statMax, Math.max(statMin, health));
  let attack = startingPoints - health;

  if (attack < statMin) {
    attack = statMin;
    health = startingPoints - attack;
  }

  if (attack > statMax) {
    attack = statMax;
    health = startingPoints - attack;
  }

  return {
    health: Math.min(statMax, Math.max(statMin, health)),
    attack: Math.min(statMax, Math.max(statMin, attack)),
  };
}
