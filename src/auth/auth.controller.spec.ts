import { EntityManager } from '@mikro-orm/core';
import { getRepositoryToken } from '@mikro-orm/nestjs';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { PasswordReset } from '../dal/entity/passwordReset.entity';
import { User } from '../dal/entity/user.entity';
import { EmailService } from '../email/email.service';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { RegistrationGuard } from './registration.guard';

describe('AuthController', () => {
  let controller: AuthController;
  let module: TestingModule;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [
        JwtModule.register({
          secret: 'dummyaccesstoken',
        }),
      ],
      controllers: [AuthController],
      providers: [
        ConfigService,
        AuthService,
        EmailService,
        {
          provide: EntityManager,
          useValue: {
            query: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(User),
          useValue: {
            findOne: jest.fn(),
            find: jest.fn(),
            persistAndFlush: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(PasswordReset),
          useValue: {
            findOne: jest.fn(),
            find: jest.fn(),
            persistAndFlush: jest.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('RegistrationGuard', () => {
    const guardedMethods = [
      'postRegister',
      'postRegisterValidate',
      'getRegister',
    ];

    guardedMethods.forEach((method) => {
      it(`applies RegistrationGuard to ${method}`, () => {
        const guards: any[] =
          Reflect.getMetadata('__guards__', controller[method]) ?? [];
        const guardTypes = guards.map((g: any) =>
          typeof g === 'function' ? g : g.constructor,
        );
        expect(guardTypes).toContain(RegistrationGuard);
      });
    });
  });

  describe('password reset throttling', () => {
    it('throttles reset-code submission', () => {
      const limit = Reflect.getMetadata(
        'THROTTLER:LIMITdefault',
        controller['postResetCode'],
      );
      const ttl = Reflect.getMetadata(
        'THROTTLER:TTLdefault',
        controller['postResetCode'],
      );

      expect(limit).toBe(5);
      expect(ttl).toBe(10 * 60 * 1000);
    });
  });

  describe('redirects after auth form submits', () => {
    const makeReply = () => ({
      setCookie: jest.fn(),
      clearCookie: jest.fn(),
      code: jest.fn().mockReturnThis(),
      header: jest.fn(),
      send: jest.fn(),
      redirect: jest.fn(),
      view: jest.fn(),
    });

    it('uses HX-Redirect for HTMX login so browser navigates to profile', async () => {
      const authService = module.get(AuthService);
      jest.spyOn(authService, 'signIn').mockResolvedValue('jwt-token');
      const request = { headers: { 'hx-request': 'true' } };
      const reply = makeReply();

      await controller.postLogin(
        { email: 'test@example.com', password: 'Password123!' },
        request as unknown as FastifyRequest,
        reply as unknown as FastifyReply,
      );

      expect(reply.setCookie).toHaveBeenCalledWith(
        'access_token',
        'jwt-token',
        expect.objectContaining({ path: '/', httpOnly: true }),
      );
      expect(reply.header).toHaveBeenCalledWith('HX-Redirect', '/auth/profile');
      expect(reply.send).toHaveBeenCalled();
      expect(reply.redirect).not.toHaveBeenCalled();
    });

    it('keeps a normal 302 redirect for non-HTMX login', async () => {
      const authService = module.get(AuthService);
      jest.spyOn(authService, 'signIn').mockResolvedValue('jwt-token');
      const request = { headers: {} };
      const reply = makeReply();

      await controller.postLogin(
        { email: 'test@example.com', password: 'Password123!' },
        request as unknown as FastifyRequest,
        reply as unknown as FastifyReply,
      );

      expect(reply.redirect).toHaveBeenCalledWith('/auth/profile', 302);
      expect(reply.header).not.toHaveBeenCalled();
    });
  });
});
