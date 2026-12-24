--!strict
-- Pilotos simulados. curva, freno y tracción: fracción del límite que aprovechan; gas: pedal máximo.
-- Con ayuda de tracción se aprovecha el 90 % del agarre; un experto sin ayuda, algo más.

return {
	ideal = { curva = 0.96, freno = 0.95, traccion = 0.90, gas = 1.0 },
	experto = { curva = 0.94, freno = 0.90, traccion = 0.92, gas = 1.0 },
	medio = { curva = 0.80, freno = 0.60, traccion = 0.86, gas = 0.90 },
}
