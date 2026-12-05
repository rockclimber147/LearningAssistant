from getpass import getpass
from secrets import token_urlsafe

from argon2 import PasswordHasher


password = getpass("Choose the app password: ")
confirmation = getpass("Confirm the app password: ")
if len(password) < 12:
    raise SystemExit("Use a password with at least 12 characters.")
if password != confirmation:
    raise SystemExit("The passwords did not match.")

password_hash = PasswordHasher().hash(password)
session_secret = token_urlsafe(48)
print(f"LEARNING_ASSISTANT_PASSWORD_HASH='{password_hash}'")
print(f"LEARNING_ASSISTANT_SESSION_SECRET='{session_secret}'")
