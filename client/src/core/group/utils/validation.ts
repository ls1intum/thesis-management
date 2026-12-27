const WEB_ADDRESS = /^https?:\/\/[^\s/$.?#].[^\s]*$/

export const findAddressProblem = (address: string) =>
  address && !WEB_ADDRESS.test(address)
    ? 'Enter an address that starts with http:// or https://.'
    : undefined

export const findNumberProblem = (value: number | null, min: number) =>
  value === null || !Number.isInteger(value) || value < min
    ? `Enter a whole number, at least ${min}.`
    : undefined
