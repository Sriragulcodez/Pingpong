import Website from '../models/Website.js';
import MonitoringCheck from '../models/MonitoringCheck.js';
import { validateSafeUrl } from '../services/urlSecurityService.js';
import { checkSingleWebsite } from '../services/monitorService.js';

// @desc    Add a new website to monitor and run an immediate initial check
// @route   POST /api/websites
// @access  Private
export const addWebsite = async (req, res, next) => {
  try {
    const { name, url } = req.body;

    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Website name must be at least 2 characters long.',
      });
    }

    if (name.trim().length > 100) {
      return res.status(400).json({
        success: false,
        message: 'Website name cannot exceed 100 characters.',
      });
    }

    let safeUrl;
    try {
      safeUrl = await validateSafeUrl(url);
    } catch (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError.message,
      });
    }

    const duplicate = await Website.findOne({
      user: req.user._id,
      url: safeUrl,
    });

    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: 'You are already monitoring this website URL.',
      });
    }

    const website = await Website.create({
      user: req.user._id,
      name: name.trim(),
      url: safeUrl,
    });

    const { website: checkedWebsite } = await checkSingleWebsite(website);

    res.status(201).json({
      success: true,
      message: 'Website added and initial check completed.',
      website: checkedWebsite,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all websites owned by the logged-in user + recent sparkline checks + KPI summary
// @route   GET /api/websites
// @access  Private
export const getUserWebsites = async (req, res, next) => {
  try {
    const websites = await Website.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .lean();

    // Fetch recent checks in one query to render 12-bar heartbeat sparklines on each card
    const recentChecks =
      websites.length > 0
        ? await MonitoringCheck.find({ user: req.user._id })
            .sort({ checkedAt: -1 })
            .limit(websites.length * 12)
            .select('website status responseTime checkedAt')
            .lean()
        : [];

    const checksBySite = new Map();
    for (const check of recentChecks) {
      const siteId = check.website.toString();
      if (!checksBySite.has(siteId)) {
        checksBySite.set(siteId, []);
      }
      const list = checksBySite.get(siteId);
      if (list.length < 12) {
        list.push(check);
      }
    }

    const enrichedWebsites = websites.map((site) => ({
      ...site,
      recentChecks: (checksBySite.get(site._id.toString()) || []).reverse(),
    }));

    const totalWebsites = enrichedWebsites.length;
    const operationalWebsites = enrichedWebsites.filter(
      (site) => site.status === 'UP' || site.status === 'SLOW'
    ).length;
    const failedWebsites = enrichedWebsites.filter(
      (site) => site.status === 'DOWN'
    ).length;

    const checkedSites = enrichedWebsites.filter(
      (site) => typeof site.lastResponseTime === 'number'
    );
    const averageResponseTime =
      checkedSites.length > 0
        ? Math.round(
            checkedSites.reduce((sum, site) => sum + site.lastResponseTime, 0) /
              checkedSites.length
          )
        : 0;

    res.status(200).json({
      success: true,
      summary: {
        totalWebsites,
        operationalWebsites,
        failedWebsites,
        averageResponseTime,
      },
      websites: enrichedWebsites,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get recent monitoring check history for a user-owned website
// @route   GET /api/websites/:id/history
// @access  Private
export const getWebsiteHistory = async (req, res, next) => {
  try {
    const website = await Website.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!website) {
      return res.status(404).json({
        success: false,
        message: 'Website not found.',
      });
    }

    const checks = await MonitoringCheck.find({
      website: website._id,
      user: req.user._id,
    })
      .sort({ checkedAt: -1 })
      .limit(30);

    res.status(200).json({
      success: true,
      website,
      checks,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Manually trigger an immediate check for a user-owned website
// @route   POST /api/websites/:id/check
// @access  Private
export const triggerManualCheck = async (req, res, next) => {
  try {
    const website = await Website.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!website) {
      return res.status(404).json({
        success: false,
        message: 'Website not found.',
      });
    }

    const { website: updatedWebsite, check } = await checkSingleWebsite(website);

    res.status(200).json({
      success: true,
      message: 'Website check completed.',
      website: updatedWebsite,
      check,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a user-owned website and its monitoring history
// @route   DELETE /api/websites/:id
// @access  Private
export const deleteWebsite = async (req, res, next) => {
  try {
    const website = await Website.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!website) {
      return res.status(404).json({
        success: false,
        message: 'Website not found.',
      });
    }

    await MonitoringCheck.deleteMany({ website: website._id });

    res.status(200).json({
      success: true,
      message: 'Website and its monitoring history deleted.',
    });
  } catch (error) {
    next(error);
  }
};