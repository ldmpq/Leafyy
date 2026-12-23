import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, it } from 'vitest'
import ForgotPassword from '../../src/pages/Auth/ForgotPassword'

it('T12 explains recovery is unavailable without collecting email and returns to login', async () => {
  const container = document.createElement('div')
  const root = createRoot(container)
  try {
    await act(() => root.render(
      <MemoryRouter initialEntries={['/forgot-password']}>
        <Routes>
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/login" element={<h1>Login</h1>} />
        </Routes>
      </MemoryRouter>,
    ))
    expect(container.textContent).toContain('chưa hỗ trợ đặt lại mật khẩu qua email')
    expect(container.querySelector('form, input')).toBeNull()
    const link = container.querySelector<HTMLAnchorElement>('a[href="/login"]')
    expect(link).not.toBeNull()
    await act(() => link?.click())
    expect(container.querySelector('h1')?.textContent).toBe('Login')
  } finally {
    await act(() => root.unmount())
  }
})
