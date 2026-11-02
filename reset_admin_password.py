"""Forgot the admin password you set in the admin panel?  Run:   python reset_admin_password.py

It removes the password stored in the database, signs out every admin session, and goes back to the
ADMIN_TOKEN written in your .env file (or in your host's environment variables).
"""
import main

_, version = main.admin_state()
with main.session() as con:
    con.execute("DELETE FROM admin_settings WHERE key='pw_hash'")
    con.execute("INSERT INTO admin_settings(key, value) VALUES('pw_version', ?) "
                "ON CONFLICT(key) DO UPDATE SET value=excluded.value", (str(version + 1),))
print("Done. Admin sessions were signed out.")
print("You can now sign in at /#admin with ADMIN_TOKEN from your .env file." if main.ADMIN_TOKEN
      else "ADMIN_TOKEN is not set: add ADMIN_TOKEN=... to your .env file first, then sign in at /#admin.")
