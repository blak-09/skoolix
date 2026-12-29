export function StaffFields(){
  const field="mt-1 block w-full rounded-lg border border-line p-3";
  return <fieldset className="grid min-w-0 gap-3">
    <legend className="mb-2 font-semibold">Staff activation</legend>
    <label>Activation code<input required type="password" name="activation" autoComplete="off" className={field} minLength={43} maxLength={43}/></label>
    <label>Designation<input required name="designation" className={field} maxLength={80}/></label>
    <label>Employee ID (optional)<input name="employee" className={field} maxLength={40}/></label>
    <label>Preferred language<select name="language" className={field}><option value="en">English</option><option value="hi">Hindi</option></select></label>
    <p className="text-sm text-muted">This private code works once for the invited email and expires after 48 hours. Ask the issuing administrator for a replacement if needed.</p>
  </fieldset>;
}
