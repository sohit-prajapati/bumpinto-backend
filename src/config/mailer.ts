import nodemailer from "nodemailer";
import { GMAIL_USER, GMAIL_APP_PASSWORD } from "./env";
import logger from "./logger";

export const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: GMAIL_USER,
    pass: GMAIL_APP_PASSWORD,
  },
});

// Verify connection once at startup — logs a warning if credentials are wrong
transporter.verify((err) => {
  if (err) {
    logger.warn(`Mailer not ready: ${err.message}`);
  } else {
    logger.info(`Mailer ready — sending from ${GMAIL_USER}`);
  }
});
