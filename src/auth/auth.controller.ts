import {
  Body,
  Controller,
  Get,
  Logger,
  Post,
  Query,
  Redirect,
  Render,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { I18n, I18nContext } from 'nestjs-i18n';
import { AuthGuard } from './auth.guard';
import { RegistrationGuard } from './registration.guard';
import { AuthService } from './auth.service';
import { EmailDto } from './dto/email.dto';
import { LoginDto } from './dto/login.dto';
import { Payload } from './dto/payload.dto';
import { RegisterDto } from './dto/register.dto';
import { ResetPasswordDto } from './dto/resetPassword.dto';
import { User } from './user.decorator';
import { UpdateEmailDto } from './dto/updateEmail.dto';
import { minutes, seconds, Throttle } from '@nestjs/throttler';

@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(private authService: AuthService) {}

  /**
   * HTMX follows a 302 redirect via XHR and swaps the destination into the
   * current page, leaving the browser URL on the form and skipping full-page
   * scripts (e.g. Cloudflare email obfuscation decoding). For HTMX requests,
   * instruct the client to perform a real navigation instead.
   */
  private redirectAfterSubmit(
    request: FastifyRequest,
    reply: FastifyReply,
    location: string,
  ): any {
    if (request.headers['hx-request'] === 'true') {
      reply.header('HX-Redirect', location);
      // Explicit 200: POST handlers otherwise default to 201 Created,
      // which breaks HTMX clients expecting a success redirect.
      return reply.code(200).send();
    }
    return reply.redirect(location, 302);
  }

  @UseGuards(RegistrationGuard)
  @Post('register')
  async postRegister(
    @I18n() i18n: I18nContext,
    @Body() body: RegisterDto,
    @Req() request: FastifyRequest,
    @Res() reply: FastifyReply,
  ): Promise<any> {
    const instance = plainToInstance(RegisterDto, body);
    const validationErrors = await i18n.validate(instance);
    if (validationErrors.length) {
      return reply.view('auth/register', {
        layout: 'layout',
        input: body,
        validationErrors,
        ...((reply as any).locals ?? {}),
      });
    }

    const allowedSecretCode = process.env.REGISTRATION_SECRET_CODE;

    if (allowedSecretCode && (body as any).secretCode !== allowedSecretCode) {
      return reply.view('auth/register', {
        layout: 'layout',
        input: body,
        errorMessage: 'Registration requires a valid Admin Approval Code.',
        ...((reply as any).locals ?? {}),
      });
    }
    const jwt = await this.authService.register(body.email, body.password);
    reply.setCookie('access_token', jwt, {
      path: '/',
      maxAge: 365 * 24 * 60 * 60 * 1000,
      httpOnly: true,
    });
    return this.redirectAfterSubmit(request, reply, '/auth/profile');
  }

  @UseGuards(RegistrationGuard)
  @Render('auth/register')
  @Post('validate/register')
  async postRegisterValidate(
    @I18n() i18n: I18nContext,
    @Body() body: RegisterDto,
  ) {
    const instance = plainToInstance(RegisterDto, body);
    const validationErrors = await i18n.validate(instance);
    if (validationErrors.length) {
      return {
        input: body,
        validationErrors,
      };
    }

    return { input: body };
  }

  // Key login throttling by account and IP so shared NAT addresses and
  // parallel browser test projects do not exhaust a single per-IP bucket,
  // while each account still gets a bounded number of attempts per IP.
  @Throttle({
    default: {
      limit: 10,
      ttl: seconds(60),
      getTracker: (req) => {
        const email =
          typeof req.body?.email === 'string'
            ? req.body.email.trim().toLowerCase()
            : '';
        return `${req.ip}:${email}`;
      },
    },
  })
  @Post('login')
  async postLogin(
    @Body() loginDto: LoginDto,
    @Req() request: FastifyRequest,
    @Res() reply: FastifyReply,
  ) {
    try {
      const jwt = await this.authService.signIn(
        loginDto.email,
        loginDto.password,
      );
      reply.setCookie('access_token', jwt, {
        path: '/',
        maxAge: 365 * 24 * 60 * 60 * 1000, // 365 days
        httpOnly: true, // Prevents client-side JS from reading it
      });
      return this.redirectAfterSubmit(request, reply, '/auth/profile');
    } catch (error) {
      this.logger.warn(error);
      return reply.view('auth/login', {
        layout: 'layout',
        error,
        ...((reply as any).locals ?? {}),
      });
    }
  }

  @Redirect('/')
  @Get('logout')
  getLogout(
    // https://docs.nestjs.com/techniques/cookies#use-with-express-default
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    reply.clearCookie('access_token', { path: '/' });
  }

  @Get('login')
  @Render('auth/login')
  getLogin(@I18n() i18n: I18nContext): any {
    return {
      ogTitle: i18n.t('lang.LOGIN_OG_TITLE'),
      ogDescription: i18n.t('lang.LOGIN_OG_DESC'),
    };
  }

  @Get('reset')
  @Render('auth/reset')
  getReset(@Query('email') emailQueryParam: string): any {
    return {
      input: {
        email: emailQueryParam,
      },
    };
  }

  @Throttle({ default: { limit: 5, ttl: minutes(10) } })
  @Post('reset')
  async postReset(
    @Body() emailDto: EmailDto,
    @Req() request: FastifyRequest,
    @Res() reply: FastifyReply,
  ) {
    try {
      await this.authService.sendPasswordResetEmail(emailDto.email);
      return this.redirectAfterSubmit(
        request,
        reply,
        `/auth/reset-code?email=${emailDto.email}`,
      );
    } catch (error) {
      this.logger.warn(error);
      return reply.view('auth/reset', {
        layout: 'layout',
        error,
        ...((reply as any).locals ?? {}),
      });
    }
  }

  @Get('reset-code')
  @Render('auth/reset-code')
  getResetCode(@Query('email') emailQueryParam: string): any {
    return {
      input: {
        email: emailQueryParam,
      },
    };
  }

  @Throttle({ default: { limit: 5, ttl: minutes(10) } })
  @Render('auth/reset-code')
  @Post('validate/reset-code')
  async postResetCodeValidate(
    @I18n() i18n: I18nContext,
    @Body() body: ResetPasswordDto,
  ) {
    const instance = plainToInstance(ResetPasswordDto, body);
    const validationErrors = await i18n.validate(instance);
    if (validationErrors.length) {
      return {
        input: body,
        validationErrors,
      };
    }

    return { input: body };
  }

  @Throttle({ default: { limit: 5, ttl: minutes(10) } })
  @Post('reset-code')
  async postResetCode(
    @I18n() i18n: I18nContext,
    @Body() body: ResetPasswordDto,
    @Req() request: FastifyRequest,
    @Res() reply: FastifyReply,
  ) {
    const instance = plainToInstance(ResetPasswordDto, body);
    const validationErrors = await i18n.validate(instance);
    if (validationErrors.length) {
      return reply.view('auth/reset-code', {
        layout: 'layout',
        input: body,
        validationErrors,
        ...((reply as any).locals ?? {}),
      });
    }

    await this.authService.resetPassword(body);
    return this.redirectAfterSubmit(request, reply, '/auth/login');
  }

  @UseGuards(RegistrationGuard)
  @Get('register')
  @Render('auth/register')
  getRegister(@I18n() i18n: I18nContext): any {
    return {
      ogTitle: i18n.t('lang.REGISTER_OG_TITLE'),
      ogDescription: i18n.t('lang.REGISTER_OG_DESC'),
    };
  }

  @UseGuards(AuthGuard)
  @Get('profile')
  @Render('auth/profile')
  getProfile(): any {}

  @UseGuards(AuthGuard)
  @Get('delete-account')
  @Render('auth/delete-account')
  getDeleteAccount(): any {}

  @UseGuards(AuthGuard)
  @Post('delete-account')
  async postDeleteAccount(
    @User() payload: Payload,
    @Body() loginDto: LoginDto,
    @Req() request: FastifyRequest,
    @Res() reply: FastifyReply,
  ) {
    try {
      await this.authService.signIn(loginDto.email, loginDto.password);
      await this.authService.deleteUser(payload.userId);
      reply.clearCookie('access_token', { path: '/' });
      return this.redirectAfterSubmit(request, reply, '/');
    } catch (error) {
      this.logger.warn(error);
      return reply.view('auth/delete-account', {
        layout: 'layout',
        error,
        ...((reply as any).locals ?? {}),
      });
    }
  }

  @UseGuards(AuthGuard)
  @Get('update-email')
  @Render('auth/update-email')
  getUpdateEmail() {}

  @Render('auth/update-email')
  @Post('validate/update-email')
  async postValidateUpdateEmail(
    @I18n() i18n: I18nContext,
    @Body() body: UpdateEmailDto,
  ) {
    const instance = plainToInstance(UpdateEmailDto, body);
    const validationErrors = await i18n.validate(instance);
    if (validationErrors.length) {
      return {
        input: body,
        validationErrors,
      };
    }

    return { input: body };
  }

  @UseGuards(AuthGuard)
  @Post('update-email')
  async postUpdateEmail(
    @User() payload: Payload,
    @I18n() i18n: I18nContext,
    @Body() body: UpdateEmailDto,
    @Req() request: FastifyRequest,
    @Res() reply: FastifyReply,
  ) {
    const instance = plainToInstance(UpdateEmailDto, body);
    const validationErrors = await i18n.validate(instance);
    if (validationErrors.length) {
      return reply.view('auth/update-email', {
        layout: 'layout',
        input: body,
        validationErrors,
        ...((reply as any).locals ?? {}),
      });
    }

    await this.authService.changeEmail(payload.userId, body.confirmEmail);
    return this.redirectAfterSubmit(request, reply, '/auth/profile');
  }
}
