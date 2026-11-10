// Styles shared by the administrator pages. Same look as the Records and Manage users pages.
export const panelStyle = 'overflow-hidden rounded-xl border border-[#dfe4dc] bg-[#d7d7d7]'
export const panelHeadingStyle = 'flex flex-wrap items-center gap-2 bg-[#e5ebe1] px-4 py-3'
const buttonStyle =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#36553a] disabled:cursor-not-allowed disabled:opacity-50'
export const primaryButton = `${buttonStyle} bg-[#304e34] text-white hover:bg-[#243e28]`
export const secondaryButton = `${buttonStyle} border border-[#91a390] bg-[#e0e5dc] text-[#36553a] hover:bg-[#d1dbcc]`
export const dangerButton = `${buttonStyle} border border-[#d8a99b] bg-white text-[#a3261c] hover:bg-[#fff2eb]`
export const badgeStyle = 'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold'
export const inputStyle =
  'mt-1 min-h-11 w-full rounded-lg border border-[#91a390] bg-white px-3 text-base outline-none focus:outline-2 focus:outline-[#36553a]'
export const labelStyle = 'block text-sm font-semibold text-[#36553a]'
