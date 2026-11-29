'use client';
import { EntityForm, Err } from '@/components/admin/EntityForm';
import { changePassword, createEditor } from '../../actions';

export function AccountForms({ isOwner }: { isOwner: boolean }) {
  return (
    <div className="adm-grid2" style={{ marginBottom: 18 }}>
      <section className="adm-panel">
        <div className="adm-panel-head"><h2>Change password</h2></div>
        <div className="adm-panel-body">
          <EntityForm action={changePassword}>
            <div className="f"><label htmlFor="current">Current password</label><input id="current" name="current" type="password" autoComplete="current-password" /><Err name="current" /></div>
            <div className="f"><label htmlFor="next">New password</label><input id="next" name="next" type="password" autoComplete="new-password" /><Err name="next" /><span className="help">At least 12 characters, mixing letters with numbers or symbols.</span></div>
            <div className="f"><label htmlFor="confirm">Repeat new password</label><input id="confirm" name="confirm" type="password" autoComplete="new-password" /><Err name="confirm" /></div>
            <div><button className="adm-btn">Change password</button></div>
          </EntityForm>
        </div>
      </section>
      {isOwner && (
        <section className="adm-panel">
          <div className="adm-panel-head"><h2>Add an editor</h2><p>For an assistant who helps with content</p></div>
          <div className="adm-panel-body">
            <EntityForm action={createEditor}>
              <div className="f"><label htmlFor="ename">Name</label><input id="ename" name="name" /><Err name="name" /></div>
              <div className="f"><label htmlFor="eemail">Email</label><input id="eemail" name="email" type="email" /><Err name="email" /></div>
              <div className="f"><label htmlFor="epw">Temporary password</label><input id="epw" name="password" type="password" autoComplete="new-password" /><Err name="password" /></div>
              <div><button className="adm-btn">Create editor</button></div>
            </EntityForm>
          </div>
        </section>
      )}
    </div>
  );
}
