import { BetterSqliteDriver } from '@mikro-orm/better-sqlite';
import { MikroORM } from '@mikro-orm/core';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { EmailService } from '../email/email.service';
import { File } from '../dal/entity/file.entity';
import { Garment } from '../dal/entity/garment.entity';
import { Outfit } from '../dal/entity/outfit.entity';
import { OutfitCalendar } from '../dal/entity/outfit-calendar.entity';
import { PasswordReset } from '../dal/entity/passwordReset.entity';
import { User } from '../dal/entity/user.entity';
import { UserDevice } from '../dal/entity/userDevice.entity';
import { WardrobeShare } from '../dal/entity/wardrobe-share.entity';
import {
  AuthService,
  PASSWORD_RESET_MAX_ATTEMPTS,
  PASSWORD_RESET_TTL_MS,
} from './auth.service';

describe('AuthService password reset', () => {
  const email = 'victim@example.com';
  const oldPassword = 'old-password-hash';
  const newPassword = 'New-Passw0rd!';

  let orm: MikroORM;
  let emailService: {
    sendEmailFromPrimaryAddress: jest.Mock;
  };

  const createService = () => {
    const em = orm.em.fork();
    return new AuthService(
      em.getRepository(User),
      { signAsync: jest.fn() } as unknown as JwtService,
      em,
      emailService as unknown as EmailService,
      em.getRepository(PasswordReset),
    );
  };

  const getReset = async () => {
    const em = orm.em.fork();
    const user = await em.findOneOrFail(User, { email });
    const reset = await user.passwordReset?.load();
    if (!reset) {
      throw new Error('Expected a password reset record');
    }
    return reset;
  };

  const getPassword = async () => {
    const user = await orm.em.fork().findOneOrFail(User, { email });
    return user.password;
  };

  beforeEach(async () => {
    orm = await MikroORM.init({
      driver: BetterSqliteDriver,
      dbName: ':memory:',
      entities: [
        User,
        PasswordReset,
        File,
        Garment,
        Outfit,
        OutfitCalendar,
        UserDevice,
        WardrobeShare,
      ],
      allowGlobalContext: true,
      logger: () => undefined,
    });
    await orm.schema.createSchema();

    emailService = {
      sendEmailFromPrimaryAddress: jest.fn().mockResolvedValue('message-id'),
    };

    const em = orm.em.fork();
    em.create(User, { email, password: oldPassword });
    await em.flush();
  });

  afterEach(async () => {
    await orm?.close(true);
  });

  it('rejects the correct PIN after five wrong guesses', async () => {
    await createService().sendPasswordResetEmail(email);
    const { pin } = await getReset();

    for (let i = 0; i < PASSWORD_RESET_MAX_ATTEMPTS; i++) {
      await createService().resetPassword({
        email,
        resetCode: '000000',
        password: newPassword,
        confirmPassword: newPassword,
      });
    }

    await createService().resetPassword({
      email,
      resetCode: pin,
      password: newPassword,
      confirmPassword: newPassword,
    });

    expect(await getPassword()).toBe(oldPassword);
    expect((await getReset()).attempts).toBe(PASSWORD_RESET_MAX_ATTEMPTS);
  });

  it('rejects an expired PIN', async () => {
    await createService().sendPasswordResetEmail(email);
    const em = orm.em.fork();
    const user = await em.findOneOrFail(User, { email });
    const reset = await user.passwordReset!.loadOrFail();
    const pin = reset.pin;
    reset.createdAt = new Date(Date.now() - PASSWORD_RESET_TTL_MS - 1000);
    await em.flush();

    await createService().resetPassword({
      email,
      resetCode: pin,
      password: newPassword,
      confirmPassword: newPassword,
    });

    expect(await getPassword()).toBe(oldPassword);
    expect((await getReset()).attempts).toBe(0);
  });

  it('deletes the PIN and keeps the user after a successful reset', async () => {
    await createService().sendPasswordResetEmail(email);
    const { pin } = await getReset();

    await createService().resetPassword({
      email,
      resetCode: pin,
      password: newPassword,
      confirmPassword: newPassword,
    });

    const verifyEm = orm.em.fork();
    const user = await verifyEm.findOneOrFail(
      User,
      { email },
      { populate: ['passwordReset'] },
    );
    expect(await bcrypt.compare(newPassword, user.password)).toBe(true);
    expect(user.passwordReset).toBeNull();
    expect(await orm.em.fork().count(PasswordReset, {})).toBe(0);

    await createService().resetPassword({
      email,
      resetCode: pin,
      password: 'Another-Pass1!',
      confirmPassword: 'Another-Pass1!',
    });
    expect(await bcrypt.compare(newPassword, await getPassword())).toBe(true);
  });

  it('reuses the reset record and resets attempts when a new PIN is sent', async () => {
    await createService().sendPasswordResetEmail(email);
    const first = await getReset();

    await createService().resetPassword({
      email,
      resetCode: '000000',
      password: newPassword,
      confirmPassword: newPassword,
    });
    expect((await getReset()).attempts).toBe(1);

    await createService().sendPasswordResetEmail(email);
    const second = await getReset();

    expect(second.id).toBe(first.id);
    expect(second.attempts).toBe(0);
    expect(await orm.em.fork().count(PasswordReset, {})).toBe(1);

    await createService().resetPassword({
      email,
      resetCode: second.pin,
      password: newPassword,
      confirmPassword: newPassword,
    });
    expect(await bcrypt.compare(newPassword, await getPassword())).toBe(true);
  });
});
