import { EntityManager, EntityRepository, raw, ref } from '@mikro-orm/core';
import { InjectRepository } from '@mikro-orm/nestjs';
import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { User } from '../dal/entity/user.entity';
import * as bcrypt from 'bcryptjs';
import { ChangePasswordDto } from './dto/changePassword.dto';
import { Payload } from './dto/payload.dto';
import { EmailService } from '../email/email.service';
import { PasswordReset } from '../dal/entity/passwordReset.entity';
import { randomInt } from 'crypto';
import { ResetPasswordDto } from './dto/resetPassword.dto';
import Handlebars from 'handlebars';
import { readFileSync } from 'fs';
import { join } from 'path';

export const PASSWORD_RESET_MAX_ATTEMPTS = 5;
export const PASSWORD_RESET_TTL_MS = 15 * 60 * 1000;

@Injectable()
export class AuthService {
  private logger = new Logger(AuthService.name);
  private readonly passwordResetTemplate: Handlebars.TemplateDelegate;

  constructor(
    @InjectRepository(User)
    private readonly userRepository: EntityRepository<User>,
    private jwtService: JwtService,
    private readonly em: EntityManager,
    private emailService: EmailService,
    @InjectRepository(PasswordReset)
    private passwordResetRepository: EntityRepository<PasswordReset>,
  ) {
    this.passwordResetTemplate = Handlebars.compile(
      readFileSync(
        join(__dirname, '..', '..', 'views', 'email', 'password-reset.hbs'),
        'utf-8',
      ),
    );
  }

  async register(email: string, password: string): Promise<string> {
    this.logger.debug(this.register.name);
    const existingUser = await this.userRepository.findOne({ email });
    if (existingUser) {
      this.logger.debug(`User already exists with email address: ${email}`);
      throw new HttpException('Forbidden', HttpStatus.FORBIDDEN);
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const user = this.userRepository.create({
      email,
      password: hashedPassword,
    } as User);
    await this.em.persistAndFlush(user);

    return this.jwtService.signAsync({
      userId: user.id,
      email: user.email,
      pwf: hashedPassword.slice(-8),
    } as Payload);
  }

  async signIn(email: string, password: string): Promise<string> {
    const user = await this.userRepository.findOneOrFail({ email });
    const valid = await bcrypt.compare(password, user?.password);
    if (!valid) {
      throw new UnauthorizedException();
    }
    return this.jwtService.signAsync({
      userId: user.id,
      email: user.email,
      pwf: user.password.slice(-8),
    } as Payload);
  }

  public async verifyPwf(payload: Payload) {
    // Verify password fingerprint, tokens invalidate on password change or if missing
    const user = await this.userRepository.findOneOrFail({
      id: payload.userId,
    });
    if (user.password.slice(-8) !== payload.pwf) {
      throw new UnauthorizedException();
    }
  }

  public async changePassword(userId: any, details: ChangePasswordDto) {
    this.logger.debug(this.changePassword.name);
    const user = await this.userRepository.findOneOrFail({ id: userId });

    if (await bcrypt.compare(details.oldPassword, user.password)) {
      const newHashedPassword = await bcrypt.hash(details.newPassword, 12);
      user.password = newHashedPassword;
      return await this.em.persistAndFlush(user);
    }
  }

  public async changeEmail(userId: any, newEmail: string) {
    const user = await this.userRepository.findOneOrFail({ id: userId });
    user.email = newEmail;
    await this.em.persistAndFlush(user);
  }

  async deleteUser(userId: any) {
    const user = await this.userRepository.findOneOrFail({ id: userId });
    await this.em.removeAndFlush(user);
  }

  public async resetPassword(details: ResetPasswordDto) {
    this.logger.debug(this.resetPassword.name);
    const user = await this.userRepository.findOneOrFail({
      email: details.email,
    });

    const passwordReset = await user.passwordReset?.load();
    if (!passwordReset?.createdAt) {
      return;
    }

    const cutoff = new Date(Date.now() - PASSWORD_RESET_TTL_MS);
    if (passwordReset.createdAt < cutoff) {
      return;
    }

    // Consume an attempt atomically before comparing the PIN so concurrent
    // requests cannot bypass the per-PIN limit.
    const attemptConsumed = await this.em.nativeUpdate(
      PasswordReset,
      {
        id: passwordReset.id,
        attempts: { $lt: PASSWORD_RESET_MAX_ATTEMPTS },
        createdAt: { $gte: cutoff },
      },
      { attempts: raw('attempts + 1') },
    );
    if (!attemptConsumed) {
      return;
    }

    if (passwordReset.pin !== details.resetCode) {
      return;
    }

    const hashedPassword = await bcrypt.hash(details.password, 12);
    await this.em.transactional(async (em) => {
      const resetToRemove = await em.findOne(PasswordReset, {
        id: passwordReset.id,
      });
      if (!resetToRemove) {
        return;
      }

      const userToUpdate = await em.findOneOrFail(User, { id: user.id });
      userToUpdate.password = hashedPassword;
      // Unlink before deleting; the user -> password_reset FK is ON DELETE
      // CASCADE, so deleting the reset while it is still referenced deletes
      // the user too.
      userToUpdate.passwordReset = null;
      em.remove(resetToRemove);
      await em.flush();
    });
  }

  async sendPasswordResetEmail(email: string) {
    this.logger.debug(this.sendPasswordResetEmail.name);
    const user = await this.userRepository.findOneOrFail({ email });
    const pin = randomInt(100000, 1000000).toString();
    await this.emailService.sendEmailFromPrimaryAddress({
      to: user.email!,
      subject: `Password reset for ${user.email}`,
      text: `Hello, ${user.email}, please paste in the follow to reset your password: ${pin}`,
      html: this.passwordResetTemplate({ email: user.email, pin }),
    });

    let passwordReset = await user.passwordReset?.load();
    if (passwordReset) {
      passwordReset.pin = pin;
      passwordReset.attempts = 0;
      passwordReset.createdAt = new Date();
    } else {
      passwordReset = this.passwordResetRepository.create({
        pin,
        user,
        attempts: 0,
        createdAt: new Date(),
      });
      user.passwordReset = ref(passwordReset);
    }
    await this.em.persistAndFlush(passwordReset);
  }
}
