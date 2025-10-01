'use strict';

const path = require('path');
const Datastore = require('nedb-promises');
const bcrypt = require('bcryptjs');

async function main() {
  const newPassword = process.argv[2];
  const username = process.argv[3] || 'admin';
  if (!newPassword) {
    console.error('Usage: node scripts/set_admin_password.js NEW_PASSWORD [USERNAME]');
    process.exit(1);
  }

  const admins = Datastore.create({ filename: path.join(__dirname, '..', 'admins.db'), autoload: true });
  const admin = await admins.findOne({ username });
  if (!admin) {
    console.error(`Admin user not found: ${username}`);
    process.exit(2);
  }

  const password_hash = bcrypt.hashSync(newPassword, 10);
  await admins.update({ _id: admin._id }, { $set: { password_hash } });
  console.log(`Password updated for ${username}.`);
}

main().catch((err) => { console.error(err); process.exit(1); });


